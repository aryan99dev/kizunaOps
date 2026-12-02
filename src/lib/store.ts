import { analyzeIncident, generateBilingualDraft } from "@/lib/copilot";
import { runSimulation, restoreService } from "@/lib/incident-simulator";
import { ensurePersistence, mirrorAudit, persistenceMode } from "@/lib/persistence";
import {
  buildAudit,
  buildIncidents,
  buildMessages,
  buildRunbooks,
  buildServices,
  buildTelemetry,
} from "@/lib/seed";
import { computeMetrics } from "@/lib/telemetry";
import type {
  AuditEvent,
  BilingualDraft,
  CopilotAnalysis,
  Incident,
  IncidentStatus,
  KizunaSnapshot,
  Message,
  Severity,
  ServiceNode,
  TelemetryPoint,
} from "@/lib/types";

interface StoreState {
  services: ServiceNode[];
  incidents: Incident[];
  messages: Message[];
  audit: AuditEvent[];
  telemetry: TelemetryPoint[];
  seededAt: number;
  analysesLogged: Set<string>;
}

const globalScope = globalThis as typeof globalThis & { __kizunaState?: StoreState };

function createInitialState(): StoreState {
  const now = Date.now();
  return {
    services: buildServices(),
    incidents: buildIncidents(now),
    messages: buildMessages(now),
    audit: buildAudit(now),
    telemetry: buildTelemetry(now),
    seededAt: now,
    analysesLogged: new Set<string>(),
  };
}

function state(): StoreState {
  globalScope.__kizunaState ??= createInitialState();
  return globalScope.__kizunaState;
}

function appendAudit(entry: AuditEvent): void {
  const current = state();
  current.audit = [entry, ...current.audit].slice(0, 400);
  void mirrorAudit(entry);
}

function cloneSnapshot(current: StoreState): KizunaSnapshot {
  return {
    generatedAt: new Date().toISOString(),
    persistence: persistenceMode(),
    services: structuredClone(current.services),
    incidents: structuredClone(current.incidents),
    messages: structuredClone(current.messages),
    audit: structuredClone(current.audit),
    telemetry: structuredClone(current.telemetry),
    metrics: computeMetrics(current.incidents, current.messages, current.telemetry),
    runbooks: buildRunbooks(),
  };
}

export async function getSnapshot(): Promise<KizunaSnapshot> {
  await ensurePersistence();
  return cloneSnapshot(state());
}

export function snapshotNow(): KizunaSnapshot {
  return cloneSnapshot(state());
}

export interface IncidentFilters {
  severity?: Severity | "all";
  status?: IncidentStatus | "all" | "active";
  serviceId?: string;
  query?: string;
}

export function listIncidents(filters: IncidentFilters = {}): Incident[] {
  const { severity = "all", status = "all", serviceId, query } = filters;
  const needle = query?.trim().toLowerCase();
  return state().incidents.filter((incident) => {
    if (severity !== "all" && incident.severity !== severity) return false;
    if (status === "active" && incident.status === "resolved") return false;
    if (status !== "all" && status !== "active" && incident.status !== status) return false;
    if (serviceId && incident.serviceId !== serviceId) return false;
    if (!needle) return true;
    return (
      incident.code.toLowerCase().includes(needle) ||
      incident.title.toLowerCase().includes(needle) ||
      incident.titleJa.includes(query ?? "") ||
      incident.serviceName.toLowerCase().includes(needle) ||
      incident.reporter.toLowerCase().includes(needle)
    );
  });
}

export async function simulateIncident(): Promise<KizunaSnapshot> {
  await ensurePersistence();
  const current = state();
  const now = Date.now();
  const result = runSimulation({ services: current.services, incidents: current.incidents, now });

  current.services = result.services;
  current.incidents = [result.incident, ...current.incidents];
  current.messages = [...current.messages, result.message];
  for (const event of result.audit) appendAudit(event);

  return cloneSnapshot(current);
}

export async function resolveIncident(id: string, actor: string): Promise<KizunaSnapshot> {
  await ensurePersistence();
  const current = state();
  const target = current.incidents.find((incident) => incident.id === id);
  if (!target) throw new Error(`Incident ${id} not found`);
  if (target.status === "resolved") return cloneSnapshot(current);

  const now = new Date().toISOString();
  current.incidents = current.incidents.map((incident) =>
    incident.id === id ? { ...incident, status: "resolved" as const, resolvedAt: now, assignee: actor } : incident,
  );

  const stillActive = current.incidents.some(
    (incident) => incident.serviceId === target.serviceId && incident.status !== "resolved",
  );
  if (!stillActive) {
    current.services = current.services.map((service) =>
      service.id === target.serviceId ? restoreService(service) : service,
    );
  }

  appendAudit({
    id: `aud-${Date.now()}`,
    at: now,
    actor,
    action: "incident.resolved",
    target: target.code,
    detail: `${target.severity} resolved by ${actor}; service ${target.serviceName} restored.`,
    kind: "incident",
  });

  return cloneSnapshot(current);
}

export async function updateIncidentStatus(
  id: string,
  status: IncidentStatus,
  actor: string,
): Promise<KizunaSnapshot> {
  await ensurePersistence();
  const current = state();
  const target = current.incidents.find((incident) => incident.id === id);
  if (!target) throw new Error(`Incident ${id} not found`);
  if (status === "resolved") return resolveIncident(id, actor);

  current.incidents = current.incidents.map((incident) => (incident.id === id ? { ...incident, status } : incident));
  appendAudit({
    id: `aud-${Date.now()}`,
    at: new Date().toISOString(),
    actor,
    action: "incident.status_changed",
    target: target.code,
    detail: `${target.status} → ${status}`,
    kind: "incident",
  });
  return cloneSnapshot(current);
}

export async function getCopilotAnalysis(incidentId: string): Promise<CopilotAnalysis> {
  await ensurePersistence();
  const current = state();
  const incident = current.incidents.find((entry) => entry.id === incidentId);
  if (!incident) throw new Error(`Incident ${incidentId} not found`);

  const analysis = analyzeIncident(incident, buildRunbooks(), Date.now());
  if (!current.analysesLogged.has(incident.id)) {
    current.analysesLogged.add(incident.id);
    const lead = analysis.citations[0];
    appendAudit({
      id: `aud-${Date.now()}-copilot`,
      at: new Date().toISOString(),
      actor: "KizunaOps Copilot",
      action: "copilot.analysis",
      target: incident.code,
      detail: lead
        ? `${lead.runbookId} cited (relevance ${lead.relevance.toFixed(2)}); root cause retrieved in ${analysis.retrievalMs}ms.`
        : `Root cause retrieved in ${analysis.retrievalMs}ms.`,
      kind: "copilot",
    });
  }
  return analysis;
}

export async function getBilingualDraft(incidentId: string): Promise<BilingualDraft> {
  const analysis = await getCopilotAnalysis(incidentId);
  const incident = state().incidents.find((entry) => entry.id === incidentId);
  if (!incident) throw new Error(`Incident ${incidentId} not found`);

  const draft = generateBilingualDraft(incident, analysis);
  appendAudit({
    id: `aud-${Date.now()}-draft`,
    at: new Date().toISOString(),
    actor: "KizunaOps Copilot",
    action: "translation.draft_generated",
    target: incident.code,
    detail: `Bilingual resolution drafted; ${draft.protectedTerms.length} protected terms verified.`,
    kind: "translation",
  });
  return draft;
}

export function searchAudit(query: string, kind?: string): AuditEvent[] {
  const needle = query.trim().toLowerCase();
  return state().audit.filter((event) => {
    if (kind && kind !== "all" && event.kind !== kind) return false;
    if (!needle) return true;
    return [event.actor, event.action, event.target, event.detail].some((value) =>
      value.toLowerCase().includes(needle),
    );
  });
}

export function messagesFor(incidentId: string): Message[] {
  return state().messages.filter((message) => message.incidentId === incidentId);
}

export function resetStore(): void {
  globalScope.__kizunaState = createInitialState();
}

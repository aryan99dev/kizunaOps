"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Incident, IncidentStatus, KizunaSnapshot, WorkspaceId } from "@/lib/types";

interface KizunaContextValue {
  snapshot: KizunaSnapshot;
  workspace: WorkspaceId;
  setWorkspace: (workspace: WorkspaceId) => void;
  selectedIncidentId: string;
  selectedIncident: Incident | undefined;
  selectIncident: (incidentId: string) => void;
  simulating: boolean;
  pendingIncidentId: string | null;
  error: string | null;
  dismissError: () => void;
  simulate: () => Promise<void>;
  resolveIncident: (incidentId: string) => Promise<void>;
  setIncidentStatus: (incidentId: string, status: IncidentStatus) => Promise<void>;
  copilotOpen: boolean;
  openCopilot: (incidentId?: string) => void;
  closeCopilot: () => void;
  lastPulse: { serviceId: string; at: number } | null;
}

const KizunaContext = createContext<KizunaContextValue | null>(null);
const ClockContext = createContext<number>(0);

const ENGINEER = "佐藤 美咲";

async function requestSnapshot(path: string, init?: RequestInit): Promise<KizunaSnapshot> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({ error: "Request failed" }))) as { error?: string };
    throw new Error(payload.error ?? `Request failed with ${response.status}`);
  }
  return (await response.json()) as KizunaSnapshot;
}

export function KizunaProvider({
  initialState,
  children,
}: {
  initialState: KizunaSnapshot;
  children: ReactNode;
}) {
  const [snapshot, setSnapshot] = useState(initialState);
  const [workspace, setWorkspace] = useState<WorkspaceId>("overview");
  const [selectedIncidentId, setSelectedIncidentId] = useState(
    () => initialState.incidents.find((incident) => incident.status !== "resolved")?.id ?? initialState.incidents[0]?.id ?? "",
  );
  const [simulating, setSimulating] = useState(false);
  const [pendingIncidentId, setPendingIncidentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [lastPulse, setLastPulse] = useState<{ serviceId: string; at: number } | null>(null);
  const [now, setNow] = useState(() => new Date(initialState.generatedAt).getTime());

  // Seeding the clock from the server snapshot keeps SSR and hydration identical;
  // the interval takes over only after mount.
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const selectedIncident = snapshot.incidents.find((incident) => incident.id === selectedIncidentId);

  const simulate = useCallback(async () => {
    setSimulating(true);
    setError(null);
    try {
      const next = await requestSnapshot("/api/incidents/simulate", { method: "POST" });
      setSnapshot(next);
      const created = next.incidents[0];
      if (created) {
        setSelectedIncidentId(created.id);
        setLastPulse({ serviceId: created.serviceId, at: Date.now() });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Simulation failed");
    } finally {
      setSimulating(false);
    }
  }, []);

  const resolveIncident = useCallback(async (incidentId: string) => {
    setPendingIncidentId(incidentId);
    setError(null);
    try {
      const next = await requestSnapshot(`/api/incidents/${incidentId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "resolved", actor: ENGINEER }),
      });
      setSnapshot(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Resolution failed");
    } finally {
      setPendingIncidentId(null);
    }
  }, []);

  const setIncidentStatus = useCallback(async (incidentId: string, status: IncidentStatus) => {
    setPendingIncidentId(incidentId);
    setError(null);
    try {
      const next = await requestSnapshot(`/api/incidents/${incidentId}`, {
        method: "PATCH",
        body: JSON.stringify({ status, actor: ENGINEER }),
      });
      setSnapshot(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Update failed");
    } finally {
      setPendingIncidentId(null);
    }
  }, []);

  const selectIncident = useCallback((incidentId: string) => {
    setSelectedIncidentId(incidentId);
  }, []);

  const openCopilot = useCallback((incidentId?: string) => {
    if (incidentId) setSelectedIncidentId(incidentId);
    setCopilotOpen(true);
  }, []);

  const value = useMemo<KizunaContextValue>(
    () => ({
      snapshot,
      workspace,
      setWorkspace,
      selectedIncidentId,
      selectedIncident,
      selectIncident,
      simulating,
      pendingIncidentId,
      error,
      dismissError: () => setError(null),
      simulate,
      resolveIncident,
      setIncidentStatus,
      copilotOpen,
      openCopilot,
      closeCopilot: () => setCopilotOpen(false),
      lastPulse,
    }),
    [
      snapshot,
      workspace,
      selectedIncidentId,
      selectedIncident,
      selectIncident,
      simulating,
      pendingIncidentId,
      error,
      simulate,
      resolveIncident,
      setIncidentStatus,
      copilotOpen,
      openCopilot,
      lastPulse,
    ],
  );

  return (
    <KizunaContext.Provider value={value}>
      <ClockContext.Provider value={now}>{children}</ClockContext.Provider>
    </KizunaContext.Provider>
  );
}

export function useKizuna(): KizunaContextValue {
  const context = useContext(KizunaContext);
  if (!context) throw new Error("useKizuna must be used inside KizunaProvider");
  return context;
}

export function useClock(): number {
  return useContext(ClockContext);
}

export type Severity = "P1" | "P2" | "P3" | "P4";
export type IncidentStatus = "open" | "mitigating" | "monitoring" | "resolved";
export type ServiceStatus = "healthy" | "degraded" | "critical" | "maintenance";
export type WorkspaceId = "overview" | "topology" | "triage" | "telemetry";
export type MessageRole = "customer" | "engineer" | "system" | "copilot";
export type PersistenceMode = "memory" | "postgres";

export type GlossaryCategory =
  | "security"
  | "network"
  | "data"
  | "runtime"
  | "payments"
  | "observability";

export interface GlossaryTerm {
  readonly canonical: string;
  readonly ja: string;
  readonly aliases: readonly string[];
  readonly category: GlossaryCategory;
  readonly definition: string;
  readonly locked: boolean;
}

export interface ServiceNode {
  id: string;
  name: string;
  nameJa: string;
  kind: "edge" | "service" | "datastore" | "cache";
  region: string;
  status: ServiceStatus;
  latencyMs: number;
  p95Ms: number;
  errorRate: number;
  replicas: number;
  endpoint: string;
  sparkline: number[];
  dependsOn: string[];
  owner: string;
}

export interface Incident {
  id: string;
  code: string;
  title: string;
  titleJa: string;
  severity: Severity;
  status: IncidentStatus;
  serviceId: string;
  serviceName: string;
  reporter: string;
  assignee: string;
  createdAt: string;
  slaTargetMinutes: number;
  resolvedAt: string | null;
  endpoint: string;
  summary: string;
  summaryJa: string;
  tags: string[];
  simulated: boolean;
}

export interface Message {
  id: string;
  incidentId: string;
  author: string;
  authorJa: string;
  role: MessageRole;
  bodyEn: string;
  bodyJa: string;
  at: string;
}

export interface AuditEvent {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  kind: "incident" | "translation" | "copilot" | "simulation" | "system";
}

export interface RemediationStep {
  id: string;
  order: number;
  title: string;
  titleJa: string;
  command: string | null;
  note: string;
}

export interface RunbookSection {
  id: string;
  heading: string;
  headingJa: string;
  body: string;
  bodyJa: string;
}

export interface Runbook {
  id: string;
  title: string;
  titleJa: string;
  system: string;
  updatedAt: string;
  owners: string;
  sections: RunbookSection[];
}

export interface Citation {
  runbookId: string;
  runbookTitle: string;
  sectionId: string;
  heading: string;
  excerpt: string;
  excerptJa: string;
  relevance: number;
}

export interface CopilotAnalysis {
  incidentId: string;
  incidentCode: string;
  rootCause: string;
  rootCauseJa: string;
  confidence: number;
  retrievalMs: number;
  citations: Citation[];
  steps: RemediationStep[];
  generatedAt: string;
}

export interface BilingualDraft {
  incidentCode: string;
  subject: string;
  subjectJa: string;
  bodyEn: string;
  bodyJa: string;
  protectedTerms: string[];
  generatedAt: string;
}

export interface TelemetryPoint {
  day: string;
  mttrMinutes: number;
  slaCompliance: number;
  citationAccuracy: number;
  incidents: number;
}

export interface OpsMetrics {
  activeIncidents: number;
  p1Open: number;
  mttrMinutes: number;
  slaCompliancePct: number;
  citationAccuracyPct: number;
  uptimePct: number;
  aiRetrievalMs: number;
  protectedTermCoverage: number;
}

export interface KizunaSnapshot {
  generatedAt: string;
  persistence: PersistenceMode;
  services: ServiceNode[];
  incidents: Incident[];
  messages: Message[];
  audit: AuditEvent[];
  telemetry: TelemetryPoint[];
  metrics: OpsMetrics;
  runbooks: Runbook[];
}

export interface SimulationResult {
  scenarioId: string;
  incident: Incident;
  snapshot: KizunaSnapshot;
}

import type { AuditEvent, Incident, Message, ServiceNode, Severity } from "@/lib/types";

export interface IncidentScenario {
  id: string;
  serviceId: string;
  severity: Severity;
  title: string;
  titleJa: string;
  endpoint: string;
  statusCode: number;
  latencyMs: number;
  errorRate: number;
  tags: string[];
  summary: string;
  summaryJa: string;
  reporter: string;
  assignee: string;
  cascade: { serviceId: string; latencyMs: number; errorRate: number }[];
  customerMessage: { author: string; authorJa: string; bodyEn: string; bodyJa: string };
}

export const INCIDENT_SCENARIOS: readonly IncidentScenario[] = [
  {
    id: "jpr-acquirer-timeout",
    serviceId: "japan-payment-relay",
    severity: "P1",
    title: "Japan Payment Relay returning 504 Gateway Timeout under JCB acquirer saturation",
    titleJa: "JCBアクワイアラ飽和により日本決済リレーが504 Gateway Timeoutを返却",
    endpoint: "/settlement/v3/authorize",
    statusCode: 504,
    latencyMs: 1180,
    errorRate: 6.4,
    tags: ["payments", "504", "acquirer", "P1"],
    summary:
      "JCB acquirer p95 crossed the 800ms budget and the circuit breaker opened. Retry amplification is exhausting the Connection Pool on the relay.",
    summaryJa:
      "JCBアクワイアラのp95が予算800msを超過し、サーキットブレーカーが開きました。再試行の増幅によりリレーのConnection Poolが枯渇しています。",
    reporter: "株式会社ミナト商事 決済システム部",
    assignee: "佐藤 美咲",
    cascade: [{ serviceId: "api-gateway", latencyMs: 164, errorRate: 1.8 }],
    customerMessage: {
      author: "高橋 直樹",
      authorJa: "高橋 直樹",
      bodyEn:
        "Urgent: all settlement authorizations through the Japan Payment Relay are now failing with 504 Gateway Timeout. Our JCB batch is blocked and the Connection Pool on your relay appears exhausted. We have roughly 1,900 pending authorizations. Please escalate to P1 immediately.",
      bodyJa:
        "至急のご連絡です。日本決済リレー経由の決済認証がすべて504 Gateway Timeoutで失敗しております。JCBバッチが停止しており、リレー側のConnection Poolも枯渇している模様です。未処理の認証は約1,900件ございます。直ちにP1へエスカレーションをお願いいたします。",
    },
  },
  {
    id: "gateway-cipher-mismatch",
    serviceId: "api-gateway",
    severity: "P1",
    title: "API Gateway TLS negotiation failing with ERR_SSL_VERSION_OR_CIPHER_MISMATCH",
    titleJa: "APIゲートウェイでERR_SSL_VERSION_OR_CIPHER_MISMATCHによるTLS交渉失敗",
    endpoint: "/v2/routes/authorize",
    statusCode: 502,
    latencyMs: 2410,
    errorRate: 11.2,
    tags: ["gateway", "tls", "cipher", "P1"],
    summary:
      "The evening certificate rotation removed TLS 1.2 ciphers. Partner VPN clients now abort the SSL Handshake and fall back to a degraded route.",
    summaryJa:
      "夜間の証明書ローテーションでTLS 1.2暗号が削除されました。パートナーVPNクライアントはSSL Handshakeを中断し、劣化ルートへフォールバックしています。",
    reporter: "Northwind Logistics IT",
    assignee: "山本 遥",
    cascade: [{ serviceId: "auth-service", latencyMs: 116, errorRate: 2.2 }],
    customerMessage: {
      author: "Fiona Adeyemi",
      authorJa: "フィオナ・アデイェミ",
      bodyEn:
        "Our Osaka office cannot complete the SSL Handshake to your gateway since 18:40 UTC. Clients report ERR_SSL_VERSION_OR_CIPHER_MISMATCH on every request. We have not changed our TLS configuration. This is blocking dispatch for 40 vehicles.",
      bodyJa:
        "18:40 UTC以降、大阪オフィスからゲートウェイへのSSL Handshakeが完了しません。すべてのリクエストでERR_SSL_VERSION_OR_CIPHER_MISMATCHが発生しております。当社のTLS設定は変更しておりません。40台の配送手配が停止しております。",
    },
  },
  {
    id: "redis-pool-exhaustion",
    serviceId: "redis-cache",
    severity: "P2",
    title: "Redis Cache evicting settlement keys under maxmemory pressure",
    titleJa: "maxmemory圧力によりRedisキャッシュが決済キーを削除",
    endpoint: "/v3/settlement/lookup",
    statusCode: 500,
    latencyMs: 486,
    errorRate: 12.5,
    tags: ["redis", "eviction", "pool", "P2"],
    summary:
      "used_memory is pinned at maxmemory and evicted_keys is climbing. Settlement lookups fall back to PostgreSQL and exhaust the Connection Pool.",
    summaryJa:
      "used_memoryがmaxmemoryに張り付き、evicted_keysが増加しています。決済照会がPostgreSQLへフォールバックし、Connection Poolが枯渇しています。",
    reporter: "Sakura Foods 決済システム部",
    assignee: "Marcus Oyelaran",
    cascade: [],
    customerMessage: {
      author: "小林 由紀",
      authorJa: "小林 由紀",
      bodyEn:
        "Settlement lookups are taking four seconds again and roughly one in eight requests returns 500. The gateway log shows the Connection Pool waiting for a Redis socket. We have a regulatory filing deadline at 17:00 JST.",
      bodyJa:
        "決済照会に再び4秒かかっており、約8件に1件が500を返しています。ゲートウェイログにはRedisソケット待ちのConnection Poolが記録されています。17:00 JSTに規制提出の締め切りがございます。",
    },
  },
  {
    id: "postgres-promotion-stall",
    serviceId: "postgres-primary",
    severity: "P1",
    title: "PostgreSQL primary unreachable after WAL volume saturation",
    titleJa: "WALボリューム飽和によりPostgreSQLプライマリへ到達不能",
    endpoint: "postgres://pg-primary.kizuna.internal:5432/settlement",
    statusCode: 503,
    latencyMs: 214,
    errorRate: 34.8,
    tags: ["postgres", "wal", "failover", "P1"],
    summary:
      "pg_wal has filled the data volume. Standby replay is stalled and clients receive FATAL: sorry, too many clients already. Failover is required.",
    summaryJa:
      "pg_walがデータボリュームを圧迫しています。スタンバイの再生が停止し、クライアントはFATAL: sorry, too many clients alreadyを受信しています。Failoverが必要です。",
    reporter: "Kizuna SRE on-call",
    assignee: "Marcus Oyelaran",
    cascade: [
      { serviceId: "japan-payment-relay", latencyMs: 302, errorRate: 4.1 },
      { serviceId: "auth-service", latencyMs: 88, errorRate: 1.1 },
    ],
    customerMessage: {
      author: "Kizuna SRE on-call",
      authorJa: "Kizuna SRE オンコール",
      bodyEn:
        "PagerDuty fired for pg-primary: disk at 100%, WAL replay stalled on the standby, and the Connection Pool is rejecting new sessions. Settlement writes are failing. Requesting incident commander and a Failover decision within five minutes.",
      bodyJa:
        "pg-primaryのPagerDutyが発報しました。ディスク使用率100%、スタンバイのWAL再生が停止し、Connection Poolが新規セッションを拒否しています。決済書き込みが失敗中です。インシデントコマンダーおよび5分以内のFailover判断を要請します。",
    },
  },
];

export interface SimulationInput {
  services: ServiceNode[];
  incidents: Incident[];
  now: number;
}

export interface SimulationOutput {
  scenario: IncidentScenario;
  incident: Incident;
  services: ServiceNode[];
  message: Message;
  audit: AuditEvent[];
}

function nextIncidentNumber(incidents: Incident[]): number {
  return incidents.reduce((highest, incident) => {
    const numeric = Number.parseInt(incident.code.replace(/\D/g, ""), 10);
    return Number.isFinite(numeric) ? Math.max(highest, numeric) : highest;
  }, 2480) + 1;
}

export function runSimulation({ services, incidents, now }: SimulationInput): SimulationOutput {
  const simulatedCount = incidents.filter((incident) => incident.simulated).length;
  const scenario = INCIDENT_SCENARIOS[simulatedCount % INCIDENT_SCENARIOS.length];
  if (!scenario) throw new Error("No incident scenario configured");

  const number = nextIncidentNumber(incidents);
  const code = `KZO-${number}`;
  const id = `inc-${number}`;
  const createdAt = new Date(now).toISOString();

  const incident: Incident = {
    id,
    code,
    title: scenario.title,
    titleJa: scenario.titleJa,
    severity: scenario.severity,
    status: "open",
    serviceId: scenario.serviceId,
    serviceName: services.find((service) => service.id === scenario.serviceId)?.name ?? scenario.serviceId,
    reporter: scenario.reporter,
    assignee: scenario.assignee,
    createdAt,
    slaTargetMinutes: scenario.severity === "P1" ? 15 : scenario.severity === "P2" ? 60 : 240,
    resolvedAt: null,
    endpoint: scenario.endpoint,
    summary: scenario.summary,
    summaryJa: scenario.summaryJa,
    tags: scenario.tags,
    simulated: true,
  };

  const degraded = new Map<string, { latencyMs: number; errorRate: number }>();
  degraded.set(scenario.serviceId, { latencyMs: scenario.latencyMs, errorRate: scenario.errorRate });
  for (const cascade of scenario.cascade) {
    degraded.set(cascade.serviceId, { latencyMs: cascade.latencyMs, errorRate: cascade.errorRate });
  }

  const nextServices = services.map((service) => {
    const impact = degraded.get(service.id);
    if (!impact) return service;
    const isPrimary = service.id === scenario.serviceId;
    return {
      ...service,
      status: isPrimary || impact.errorRate >= 1 ? ("critical" as const) : ("degraded" as const),
      latencyMs: impact.latencyMs,
      p95Ms: Math.round(impact.latencyMs * 2.2),
      errorRate: impact.errorRate,
      sparkline: [...service.sparkline.slice(1), impact.latencyMs],
    };
  });

  const message: Message = {
    id: `msg-${id}-intake`,
    incidentId: id,
    author: scenario.customerMessage.author,
    authorJa: scenario.customerMessage.authorJa,
    role: "customer",
    bodyEn: scenario.customerMessage.bodyEn,
    bodyJa: scenario.customerMessage.bodyJa,
    at: createdAt,
  };

  const audit: AuditEvent[] = [
    {
      id: `aud-${number}-sim`,
      at: createdAt,
      actor: "Simulation Console",
      action: "simulation.triggered",
      target: scenario.serviceId,
      detail: `Scenario ${scenario.id}; injected ${scenario.statusCode} at ${scenario.latencyMs}ms.`,
      kind: "simulation",
    },
    {
      id: `aud-${number}-create`,
      at: createdAt,
      actor: "Intake Automation",
      action: "incident.created",
      target: code,
      detail: `${scenario.severity} auto-created from telemetry; SLA target ${incident.slaTargetMinutes}m.`,
      kind: "incident",
    },
  ];

  return { scenario, incident, services: nextServices, message, audit };
}

export function restoreService(service: ServiceNode): ServiceNode {
  const restoredLatency = Math.round(service.p95Ms / 2.4);
  return {
    ...service,
    status: "healthy",
    latencyMs: restoredLatency,
    p95Ms: Math.round(restoredLatency * 2.1),
    errorRate: 0.02,
    sparkline: [...service.sparkline.slice(1), restoredLatency],
  };
}

export function incidentLogLines(incident: Incident): { level: "ERROR" | "WARN" | "INFO"; line: string }[] {
  switch (incident.serviceId) {
    case "japan-payment-relay":
      return [
        { level: "ERROR", line: "upstream timed out (110: Connection timed out) while reading response header" },
        { level: "ERROR", line: '{"upstream":"jcb-acquirer","status":504,"elapsed_ms":1180,"retry":2}' },
        { level: "WARN", line: "circuit_breaker open for acquirer=jcb after 3 consecutive p95 breaches" },
        { level: "INFO", line: "settlement_batch pending_authorizations=1904 dead_letter_depth=318" },
      ];
    case "api-gateway":
      return [
        { level: "ERROR", line: "SSL_do_handshake() failed (SSL: error:1408A0C1:SSL routines:ssl3_get_client_hello:no shared cipher)" },
        { level: "ERROR", line: '{"client":"northwind-vpn","handshake":"aborted","cipher":null}' },
        { level: "WARN", line: "route ap-northeast-1/authorize degraded: 11.2% 5xx over 60s" },
        { level: "INFO", line: "certificate rotation applied at 18:40Z, policy tls-modern-2026" },
      ];
    case "redis-cache":
      return [
        { level: "ERROR", line: "OOM command not allowed when used memory > 'maxmemory'" },
        { level: "WARN", line: "evicted_keys=48211 maxmemory=12gb used_memory=12gb" },
        { level: "WARN", line: "pool checkout wait 246ms exceeds 25ms budget" },
        { level: "INFO", line: "fallback=postgres query=settlement.lookup p95=3180ms" },
      ];
    case "postgres-primary":
      return [
        { level: "ERROR", line: "FATAL: sorry, too many clients already" },
        { level: "ERROR", line: "could not write to file \"pg_wal/00000001000004A2000000F1\": No space left on device" },
        { level: "WARN", line: "replication lag 184s on standby pg-primary-2" },
        { level: "INFO", line: "checkpoint skipped: insufficient disk budget (0.4% free)" },
      ];
    default:
      return [
        { level: "WARN", line: "elevated 401 rate on /v1/token/refresh" },
        { level: "INFO", line: "signing key kid=2026-11 rotation observed" },
      ];
  }
}

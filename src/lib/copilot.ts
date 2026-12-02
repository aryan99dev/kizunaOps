import { glossaryTermsIn, verifyProtectedTerms } from "@/lib/glossary-engine";
import type {
  BilingualDraft,
  Citation,
  CopilotAnalysis,
  Incident,
  RemediationStep,
  Runbook,
} from "@/lib/types";

const RUNBOOK_BY_SERVICE: Record<string, string> = {
  "japan-payment-relay": "RB-PAY-01",
  "api-gateway": "RB-NET-04",
  "auth-service": "RB-NET-04",
  "redis-cache": "RB-CACHE-03",
  "postgres-primary": "RB-DATA-02",
};

const RELEVANCE = [0.94, 0.82, 0.71];

const REMEDIATION: Record<string, RemediationStep[]> = {
  "RB-PAY-01": [
    {
      id: "RB-PAY-01-ST1",
      order: 1,
      title: "Freeze the relay retry budget",
      titleJa: "リレーの再試行バジェットを凍結",
      command: "kubectl -n payments set env deploy/japan-payment-relay RETRY_BUDGET=0",
      note: "Stops retry amplification so the Connection Pool can drain before the breaker is reset.",
    },
    {
      id: "RB-PAY-01-ST2",
      order: 2,
      title: "Reset the acquirer breaker on a 5% canary",
      titleJa: "5%カナリアでアクワイアラブレーカーをリセット",
      command: "kizuna relay breaker reset --acquirer jcb --canary 5 --watch p95,5xx",
      note: "Abort if 5xx exceeds 1% inside the two-minute canary window.",
    },
    {
      id: "RB-PAY-01-ST3",
      order: 3,
      title: "Replay the dead-letter queue idempotently",
      titleJa: "デッドレターキューを冪等に再処理",
      command: "kizuna dlq replay --queue settlement.authorize --consumer settlement-idempotent",
      note: "Verify the reconciliation delta against the acquirer settlement file before closing.",
    },
  ],
  "RB-NET-04": [
    {
      id: "RB-NET-04-ST1",
      order: 1,
      title: "Capture the failing ClientHello",
      titleJa: "失敗中のClientHelloを取得",
      command: "openssl s_client -connect gw.kizuna.internal:443 -tls1_2 -cipher ECDHE-RSA-AES128-GCM-SHA256",
      note: "Confirms whether the partner cipher was removed by the rotation rather than a network fault.",
    },
    {
      id: "RB-NET-04-ST2",
      order: 2,
      title: "Open a scoped legacy listener",
      titleJa: "スコープ付きレガシーリスナーを開放",
      command: "kizuna gateway listener add :8443 --tls1.2 --cidr 203.0.113.0/24 --cipher ECDHE-RSA-AES128-GCM-SHA256",
      note: "Never broaden the global listener; scope to the partner source CIDR only.",
    },
    {
      id: "RB-NET-04-ST3",
      order: 3,
      title: "Drain the legacy pool and verify",
      titleJa: "旧プールを排出し検証",
      command: "kizuna gateway drain --pool gateway-legacy --verify-ssl --timeout 120s",
      note: "Shift traffic only after the SSL Handshake completes for the canary source.",
    },
  ],
  "RB-CACHE-03": [
    {
      id: "RB-CACHE-03-ST1",
      order: 1,
      title: "Capture eviction baseline",
      titleJa: "削除のベースラインを取得",
      command: "redis-cli -h redis-primary INFO stats | grep -E 'evicted_keys|expired_keys'",
      note: "A climbing evicted_keys with flat QPS confirms eviction pressure, not load growth.",
    },
    {
      id: "RB-CACHE-03-ST2",
      order: 2,
      title: "Raise maxmemory within budget",
      titleJa: "予算内でmaxmemoryを引き上げ",
      command:
        "redis-cli -h redis-primary CONFIG SET maxmemory 13800mb && redis-cli -h redis-primary CONFIG SET maxmemory-policy allkeys-lru",
      note: "Record the previous value (12gb) for rollback; keep settlement keys under noeviction.",
    },
    {
      id: "RB-CACHE-03-ST3",
      order: 3,
      title: "Cool hot keys and watch the pool",
      titleJa: "ホットキーを冷却しプールを監視",
      command: "kizuna cache hotkeys --top 3 --enable-client-cache --namespace session",
      note: "Pool checkout wait must return below 5ms within ten minutes, otherwise fail over to the replica.",
    },
  ],
  "RB-DATA-02": [
    {
      id: "RB-DATA-02-ST1",
      order: 1,
      title: "Confirm disk headroom before promotion",
      titleJa: "昇格前にディスク余裕を確認",
      command: "kizuna pg status --node pg-primary-2 --fields pg_wal,disk_free,lag",
      note: "A promotion onto a saturated standby stalls WAL replay immediately.",
    },
    {
      id: "RB-DATA-02-ST2",
      order: 2,
      title: "Promote and recycle the pooler",
      titleJa: "昇格してプーラーを再起動",
      command: "kizuna pg promote --standby pg-primary-2 --recycle-pooler --confirm",
      note: "Terminate stale backends on the demoted node or clients will see read-only errors.",
    },
    {
      id: "RB-DATA-02-ST3",
      order: 3,
      title: "Verify zero replication lag",
      titleJa: "レプリケーション遅延ゼロを確認",
      command: "kizuna pg replication watch --target-zero --hold 5m",
      note: "Do not downgrade the incident until settlement writes reconcile against the audit trail.",
    },
  ],
};

export function selectRunbook(incident: Incident, runbooks: Runbook[]): Runbook {
  const preferredId = RUNBOOK_BY_SERVICE[incident.serviceId];
  const preferred = runbooks.find((runbook) => runbook.id === preferredId);
  if (preferred) return preferred;
  const fallback = runbooks[0];
  if (!fallback) throw new Error("Runbook corpus is empty");
  return fallback;
}

export function analyzeIncident(incident: Incident, runbooks: Runbook[], now: number): CopilotAnalysis {
  const runbook = selectRunbook(incident, runbooks);
  const citations: Citation[] = runbook.sections.map((section, index) => {
    const sectionTerms = glossaryTermsIn(`${section.body} ${incident.summary}`);
    const overlap = sectionTerms.filter((term) => glossaryTermsIn(incident.title).includes(term)).length;
    return {
      runbookId: runbook.id,
      runbookTitle: runbook.title,
      sectionId: section.id,
      heading: section.heading,
      excerpt: section.body,
      excerptJa: section.bodyJa,
      relevance: Math.min(0.99, (RELEVANCE[index] ?? 0.6) + overlap * 0.01),
    };
  });

  citations.sort((left, right) => right.relevance - left.relevance);

  return {
    incidentId: incident.id,
    incidentCode: incident.code,
    rootCause: `${incident.summary} The cited runbook attributes this class of failure to ${citations[0]?.heading.toLowerCase() ?? "upstream saturation"}.`,
    rootCauseJa: `${incident.summaryJa} 参照ランブックでは、この種の障害は「${citations[0]?.heading ?? "上流の飽和"}」に起因するとされています。`,
    confidence: 0.93,
    retrievalMs: 196 + runbook.sections.length * 6,
    citations,
    steps: REMEDIATION[runbook.id] ?? REMEDIATION["RB-CACHE-03"] ?? [],
    generatedAt: new Date(now).toISOString(),
  };
}

function joinJa(items: string[]): string {
  return items.join("、");
}

export function generateBilingualDraft(incident: Incident, analysis: CopilotAnalysis): BilingualDraft {
  const runbookId = analysis.citations[0]?.runbookId ?? "KizunaOps runbook";
  const runbookTitle = analysis.citations[0]?.runbookTitle ?? "KizunaOps runbook";
  const firstStep = analysis.steps[0];
  const secondStep = analysis.steps[1];
  const protectedTerms = [
    ...new Set(
      [...analysis.citations.flatMap((citation) => glossaryTermsIn(citation.excerpt))]
        .filter((term) => term.locked)
        .map((term) => term.canonical),
    ),
  ];

  const bodyEn = [
    `Dear ${incident.reporter},`,
    "",
    `Thank you for your patience while we investigated ${incident.code}. Our current assessment is that ${analysis.rootCause.split(". ")[0]?.toLowerCase() ?? "an upstream dependency is saturated"}.`,
    "",
    `We have started remediation following ${runbookId} — ${runbookTitle}:`,
    ...analysis.steps.map((step) => `${step.order}. ${step.title}${step.command ? ` — ${step.command}` : ""}`),
    "",
    `Next update in 20 minutes, or immediately after ${firstStep ? firstStep.title.toLowerCase() : "the first remediation step"} completes.`,
    "",
    "Kind regards,",
    `${incident.assignee} · KizunaOps Support`,
  ].join("\n");

  const protectedLine = protectedTerms.length > 0 ? `技術用語（原文保持）: ${joinJa(protectedTerms)}` : "";

  const bodyJa = [
    `${incident.reporter} 御中`,
    "",
    "いつもお世話になっております。KizunaOps サポートでございます。",
    `${incident.code} につきまして、ご連絡いただき誠にありがとうございます。`,
    "",
    `現時点におきましては、${analysis.citations[0]?.heading ?? "上流サービスの飽和"}が根本原因である可能性が高いと判断しております。`,
    `対応として、${runbookId}（${runbookTitle}）に基づき以下の作業を開始いたしました。`,
    ...analysis.steps.map((step) => `${step.order}. ${step.titleJa}`),
    secondStep ? `なお、${secondStep.titleJa}の完了後にあらためてご連絡いたします。` : "",
    "",
    "ご不便をおかけしておりますことを深くお詫び申し上げます。",
    "引き続き、状況を監視してまいります。",
    "",
    protectedLine,
    "",
    "何卒よろしくお願い申し上げます。",
    `${incident.assignee} · KizunaOps サポート`,
  ]
    .filter((line) => line !== "")
    .join("\n\n");

  const missing = verifyProtectedTerms(bodyEn, bodyJa);
  const guardedJa = missing.length > 0 ? `${bodyJa}\n\n技術用語（原文保持）: ${joinJa(missing)}` : bodyJa;

  return {
    incidentCode: incident.code,
    subject: `[${incident.code}] Remediation underway — ${incident.title}`,
    subjectJa: `【${incident.code}】復旧対応の進捗について（${incident.titleJa}）`,
    bodyEn,
    bodyJa: guardedJa,
    protectedTerms: [...new Set([...protectedTerms, ...missing])],
    generatedAt: new Date().toISOString(),
  };
}

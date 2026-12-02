import type {
  AuditEvent,
  Incident,
  Message,
  Runbook,
  ServiceNode,
  TelemetryPoint,
} from "@/lib/types";
import { sparkline } from "@/lib/utils";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const SLA_TARGET_MINUTES = { P1: 15, P2: 60, P3: 240, P4: 1440 } as const;

export function buildServices(): ServiceNode[] {
  return [
    {
      id: "api-gateway",
      name: "API Gateway",
      nameJa: "APIゲートウェイ",
      kind: "edge",
      region: "ap-northeast-1 · us-east-1",
      status: "healthy",
      latencyMs: 42,
      p95Ms: 88,
      errorRate: 0.02,
      replicas: 6,
      endpoint: "https://gw.kizuna.internal/v2",
      sparkline: sparkline(11, 44, 14),
      dependsOn: ["auth-service", "japan-payment-relay"],
      owner: "Edge Platform",
    },
    {
      id: "auth-service",
      name: "Auth Service",
      nameJa: "認証サービス",
      kind: "service",
      region: "ap-northeast-1",
      status: "healthy",
      latencyMs: 28,
      p95Ms: 61,
      errorRate: 0.01,
      replicas: 4,
      endpoint: "https://auth.kizuna.internal/v1/token",
      sparkline: sparkline(23, 27, 9),
      dependsOn: ["postgres-primary", "redis-cache"],
      owner: "Identity & Access",
    },
    {
      id: "japan-payment-relay",
      name: "Japan Payment Relay",
      nameJa: "日本決済リレー",
      kind: "service",
      region: "ap-northeast-1 · osaka",
      status: "healthy",
      latencyMs: 96,
      p95Ms: 214,
      errorRate: 0.03,
      replicas: 3,
      endpoint: "https://jpr.kizuna.internal/settlement/v3",
      sparkline: sparkline(37, 104, 26),
      dependsOn: ["postgres-primary", "redis-cache"],
      owner: "Payments Integration",
    },
    {
      id: "postgres-primary",
      name: "PostgreSQL Primary",
      nameJa: "PostgreSQLプライマリ",
      kind: "datastore",
      region: "ap-northeast-1a",
      status: "healthy",
      latencyMs: 6,
      p95Ms: 14,
      errorRate: 0,
      replicas: 1,
      endpoint: "postgres://pg-primary.kizuna.internal:5432/settlement",
      sparkline: sparkline(53, 6, 3),
      dependsOn: [],
      owner: "Data Reliability",
    },
    {
      id: "redis-cache",
      name: "Redis Cache",
      nameJa: "Redisキャッシュ",
      kind: "cache",
      region: "ap-northeast-1a",
      status: "degraded",
      latencyMs: 118,
      p95Ms: 246,
      errorRate: 0.4,
      replicas: 2,
      endpoint: "redis://redis-primary.kizuna.internal:6379",
      sparkline: sparkline(71, 96, 34),
      dependsOn: [],
      owner: "Data Reliability",
    },
  ];
}

export function buildRunbooks(): Runbook[] {
  return [
    {
      id: "RB-PAY-01",
      title: "Japan Payment Relay — upstream timeout triage",
      titleJa: "日本決済リレー — 上流タイムアウト一次対応",
      system: "Japan Payment Relay",
      updatedAt: "2026-11-18",
      owners: "Payments Integration · 決済連携チーム",
      sections: [
        {
          id: "RB-PAY-01-S1",
          heading: "Confirm acquirer saturation before touching the relay",
          headingJa: "リレー変更前にアクワイアラ飽和を確認する",
          body: "A 504 Gateway Timeout from the relay is usually downstream of the acquirer circuit breaker, not the relay itself. Compare p95 settlement latency against the 800ms acquirer budget. If JCB or Mitsubishi UFJ Nicos p95 exceeds 800ms for three consecutive minutes, the breaker is open and retries are amplifying load.",
          bodyJa: "リレーからの504 Gateway Timeoutは、リレー自体ではなくアクワイアラのサーキットブレーカー由来であることが大半です。決済p95レイテンシをアクワイアラ予算800msと比較してください。JCBまたは三菱UFJニコスのp95が3分連続で800msを超える場合、ブレーカーは開いており、再試行が負荷を増幅しています。",
        },
        {
          id: "RB-PAY-01-S2",
          heading: "Freeze retries and reset the breaker with a canary window",
          headingJa: "再試行を凍結し、カナリア枠でブレーカーをリセットする",
          body: "Set the relay to retry-budget zero so the Connection Pool drains, then reset the acquirer breaker with a 5% canary for two minutes. Watch the error rate on the /settlement/v3/authorize endpoint; abort if 5xx exceeds 1% inside the canary.",
          bodyJa: "リレーの再試行バジェットをゼロにしてConnection Poolを排出した後、5%のカナリアで2分間アクワイアラブレーカーをリセットします。/settlement/v3/authorizeのエラー率を監視し、カナリア中に5xxが1%を超えた場合は中止してください。",
        },
        {
          id: "RB-PAY-01-S3",
          heading: "Reconcile settlement batches before closing the incident",
          headingJa: "インシデントクローズ前に決済バッチを照合する",
          body: "Replay the dead-letter queue through the idempotent settlement consumer, then reconcile the daily batch against the acquirer settlement file. Never close a P1 payment incident until the reconciliation delta is zero.",
          bodyJa: "デッドレターキューを冪等な決済コンシューマ経由で再処理し、日次バッチをアクワイアラの決済ファイルと照合します。照合差分がゼロになるまでP1決済インシデントをクローズしないでください。",
        },
      ],
    },
    {
      id: "RB-NET-04",
      title: "TLS termination and handshake failure playbook",
      titleJa: "TLS終端およびハンドシェイク障害対応手順",
      system: "API Gateway",
      updatedAt: "2026-10-29",
      owners: "Edge Platform · エッジ基盤",
      sections: [
        {
          id: "RB-NET-04-S1",
          heading: "Isolate the failing cipher suite",
          headingJa: "失敗している暗号スイートを切り分ける",
          body: "ERR_SSL_VERSION_OR_CIPHER_MISMATCH almost always follows a certificate rotation that dropped TLS 1.2 ciphers for an older acquirer or partner VPN. Capture the ClientHello with openssl s_client and compare the negotiated cipher against the partner's published allowlist.",
          bodyJa: "ERR_SSL_VERSION_OR_CIPHER_MISMATCHは、古いアクワイアラやパートナーVPN向けのTLS 1.2暗号を削除した証明書ローテーションの直後に発生することがほとんどです。openssl s_clientでClientHelloを取得し、ネゴシエートされた暗号をパートナーの公開許可リストと比較してください。",
        },
        {
          id: "RB-NET-04-S2",
          heading: "Re-enable the legacy suite behind a scoped listener",
          headingJa: "スコープ付きリスナーでレガシー暗号を再有効化する",
          body: "Do not broaden the global listener. Add a dedicated :8443 listener restricted to the partner source CIDR with TLS 1.2 and ECDHE-RSA-AES128-GCM-SHA256, then drain the old pool. Verify the SSL Handshake completes before shifting 100% of traffic.",
          bodyJa: "グローバルリスナーを広げないでください。パートナー送信元CIDRに限定した専用の:8443リスナーをTLS 1.2およびECDHE-RSA-AES128-GCM-SHA256で追加し、旧プールを排出します。トラフィックを100%移行する前にSSL Handshakeの完了を確認してください。",
        },
        {
          id: "RB-NET-04-S3",
          heading: "Make the rotation reversible",
          headingJa: "ローテーションを可逆にする",
          body: "Keep the previous certificate and cipher policy cached for 72 hours. A Failover back to the prior policy must be a single flag flip, not a redeploy.",
          bodyJa: "以前の証明書と暗号ポリシーを72時間キャッシュしてください。以前のポリシーへのFailoverは再デプロイではなく、単一フラグの切り替えで完了する必要があります。",
        },
      ],
    },
    {
      id: "RB-CACHE-03",
      title: "Redis eviction pressure and hot-key recovery",
      titleJa: "Redis削除圧力およびホットキー復旧手順",
      system: "Redis Cache",
      updatedAt: "2026-11-06",
      owners: "Data Reliability · データ信頼性",
      sections: [
        {
          id: "RB-CACHE-03-S1",
          heading: "Confirm eviction, not eviction of a healthy cache",
          headingJa: "正常なキャッシュではなく削除発生を確認する",
          body: "A rising p95 with a flat QPS means evicted_keys is climbing while used_memory sits at maxmemory. Check INFO stats for evicted_keys and compare against the Connection Pool checkout wait; if checkout wait exceeds 25ms, clients are blocked on pool exhaustion.",
          bodyJa: "QPSが横ばいでp95が上昇する場合、used_memoryがmaxmemoryに達したままevicted_keysが増加しています。INFO statsでevicted_keysを確認し、Connection Poolのチェックアウト待機と比較してください。待機が25msを超える場合、クライアントはプール枯渇でブロックされています。",
        },
        {
          id: "RB-CACHE-03-S2",
          heading: "Raise maxmemory only with a memory budget",
          headingJa: "メモリ予算とともにmaxmemoryを引き上げる",
          body: "Increase maxmemory by at most 15% and set maxmemory-policy allkeys-lru for the session namespace while keeping settlement keys in noeviction. Never run CONFIG SET maxmemory without recording the previous value for rollback.",
          bodyJa: "maxmemoryの引き上げは最大15%とし、セッション名前空間にはallkeys-lruを設定しつつ、決済キーはnoevictionを維持します。ロールバック用に以前の値を記録せずにCONFIG SET maxmemoryを実行しないでください。",
        },
        {
          id: "RB-CACHE-03-S3",
          heading: "Cool the hot key and verify pool recovery",
          headingJa: "ホットキーを冷却しプール回復を確認する",
          body: "Enable client-side caching for the top three hot keys, then watch pool checkout latency return under 5ms. If checkout wait does not recover within ten minutes, Failover to the replica and rebuild the primary.",
          bodyJa: "上位3つのホットキーにクライアントサイドキャッシュを有効化し、プールチェックアウト遅延が5ms未満に戻ることを確認します。10分以内に回復しない場合はレプリカへFailoverし、プライマリを再構築してください。",
        },
      ],
    },
    {
      id: "RB-DATA-02",
      title: "PostgreSQL failover and connection pool recovery",
      titleJa: "PostgreSQLフェイルオーバーおよびコネクションプール復旧",
      system: "PostgreSQL Primary",
      updatedAt: "2026-09-14",
      owners: "Data Reliability · データ信頼性",
      sections: [
        {
          id: "RB-DATA-02-S1",
          heading: "Verify disk saturation before promoting a replica",
          headingJa: "レプリカ昇格前にディスク飽和を確認する",
          body: "A stalled promotion is usually WAL replay blocked on a full data volume. Confirm pg_wal size and disk free space on the replica before issuing promotion; a Failover onto a saturated replica will immediately re-stall.",
          bodyJa: "昇格の停止は通常、データボリューム満杯によるWAL再生のブロックです。昇格を発行する前にレプリカのpg_walサイズと空き容量を確認してください。飽和したレプリカへのFailoverは直ちに再停止します。",
        },
        {
          id: "RB-DATA-02-S2",
          heading: "Drain and rebuild the Connection Pool",
          headingJa: "Connection Poolを排出して再構築する",
          body: "After promotion, terminate stale backends on the old primary, then recycle the pooler. Clients holding pooled connections to the demoted node will surface as read-only transaction errors until the pool is recycled.",
          bodyJa: "昇格後、旧プライマリの古いバックエンドを終了し、プーラーを再起動します。降格ノードへのプール接続を保持するクライアントは、プール再起動まで読み取り専用トランザクションエラーとなります。",
        },
        {
          id: "RB-DATA-02-S3",
          heading: "Confirm replication lag is zero before closing",
          headingJa: "クローズ前にレプリケーション遅延ゼロを確認する",
          body: "Re-attach the old primary as a replica and wait for replication lag to hold at zero for five minutes. Settlement writes must be verified against the audit trail before the incident can be downgraded.",
          bodyJa: "旧プライマリをレプリカとして再アタッチし、レプリケーション遅延が5分間ゼロで安定するまで待機します。インシデントをダウングレードする前に、決済書き込みを監査証跡と照合する必要があります。",
        },
      ],
    },
  ];
}

export function buildIncidents(now: number): Incident[] {
  return [
    {
      id: "inc-2481",
      code: "KZO-2481",
      title: "Cache eviction pressure drives p95 read latency on settlement lookups",
      titleJa: "キャッシュ削除圧力により決済照会のread p95レイテンシが上昇",
      severity: "P2",
      status: "mitigating",
      serviceId: "redis-cache",
      serviceName: "Redis Cache",
      reporter: "高橋 直樹 · Minato Trading",
      assignee: "佐藤 美咲",
      createdAt: new Date(now - 22 * MINUTE).toISOString(),
      slaTargetMinutes: SLA_TARGET_MINUTES.P2,
      resolvedAt: null,
      endpoint: "/v3/settlement/lookup",
      summary:
        "Minato Trading reports intermittent 3–4s settlement lookups during the 10:00 JST batch. Redis used_memory is pinned at maxmemory and evicted_keys is climbing.",
      summaryJa:
        "ミナト商事より、10:00 JSTバッチ中の決済照会が断続的に3〜4秒かかるとの連絡。Redisのused_memoryがmaxmemoryに張り付き、evicted_keysが増加しています。",
      tags: ["redis", "latency", "settlement", "P2"],
      simulated: false,
    },
    {
      id: "inc-2479",
      code: "KZO-2479",
      title: "Intermittent 504 Gateway Timeout from Japan Payment Relay during JCB batch window",
      titleJa: "JCBバッチ時間帯に日本決済リレーから断続的な504 Gateway Timeout",
      severity: "P1",
      status: "resolved",
      serviceId: "japan-payment-relay",
      serviceName: "Japan Payment Relay",
      reporter: "Sakura Foods 決済システム部",
      assignee: "田中 健太",
      createdAt: new Date(now - 5 * HOUR).toISOString(),
      slaTargetMinutes: SLA_TARGET_MINUTES.P1,
      resolvedAt: new Date(now - 173 * MINUTE).toISOString(),
      endpoint: "/settlement/v3/authorize",
      summary:
        "JCB acquirer p95 crossed 800ms and the circuit breaker opened, amplifying retries. Retry budget was frozen and the breaker was reset on a 5% canary.",
      summaryJa:
        "JCBアクワイアラのp95が800msを超えてサーキットブレーカーが開き、再試行が増幅しました。再試行バジェットを凍結し、5%カナリアでブレーカーをリセットしました。",
      tags: ["payments", "504", "circuit-breaker", "P1"],
      simulated: false,
    },
    {
      id: "inc-2476",
      code: "KZO-2476",
      title: "Enterprise SSO token refresh returns 401 for three tenants",
      titleJa: "3テナントでエンタープライズSSOのトークン更新が401を返却",
      severity: "P3",
      status: "open",
      serviceId: "auth-service",
      serviceName: "Auth Service",
      reporter: "Northwind Logistics IT",
      assignee: "Priya Raghavan",
      createdAt: new Date(now - 3 * HOUR).toISOString(),
      slaTargetMinutes: SLA_TARGET_MINUTES.P3,
      resolvedAt: null,
      endpoint: "/v1/token/refresh",
      summary:
        "Refresh tokens issued before the November signing-key rotation fail signature validation. Three tenants are forcing re-authentication as a workaround.",
      summaryJa:
        "11月の署名キーローテーション以前に発行されたリフレッシュトークンが署名検証に失敗しています。3テナントは回避策として再認証を実施中です。",
      tags: ["auth", "sso", "token-refresh", "P3"],
      simulated: false,
    },
    {
      id: "inc-2470",
      code: "KZO-2470",
      title: "Replica promotion stalled after primary disk saturation",
      titleJa: "プライマリのディスク飽和後にレプリカ昇格が停止",
      severity: "P1",
      status: "resolved",
      serviceId: "postgres-primary",
      serviceName: "PostgreSQL Primary",
      reporter: "Kizuna SRE on-call",
      assignee: "Marcus Oyelaran",
      createdAt: new Date(now - 27 * HOUR).toISOString(),
      slaTargetMinutes: SLA_TARGET_MINUTES.P1,
      resolvedAt: new Date(now - 26 * HOUR).toISOString(),
      endpoint: "postgres://pg-primary.kizuna.internal:5432/settlement",
      summary:
        "WAL replay was blocked by a full data volume on the standby. Space was reclaimed and the failover completed with zero settlement delta.",
      summaryJa:
        "スタンバイのデータボリューム満杯によりWAL再生がブロックされました。容量を解放し、決済差分ゼロでフェイルオーバーが完了しました。",
      tags: ["postgres", "failover", "wal", "P1"],
      simulated: false,
    },
    {
      id: "inc-2465",
      code: "KZO-2465",
      title: "Canary routing weight drifted in ap-northeast-1",
      titleJa: "ap-northeast-1でカナリアルーティングの重みが逸脱",
      severity: "P4",
      status: "resolved",
      serviceId: "api-gateway",
      serviceName: "API Gateway",
      reporter: "Yuki Okonkwo · Edge Platform",
      assignee: "山本 遥",
      createdAt: new Date(now - 3 * DAY).toISOString(),
      slaTargetMinutes: SLA_TARGET_MINUTES.P4,
      resolvedAt: new Date(now - 69 * HOUR).toISOString(),
      endpoint: "https://gw.kizuna.internal/v2/routes",
      summary:
        "A config sync left canary weight at 38% instead of 5%. Traffic was rebalanced and drift detection now alerts on variance above 2%.",
      summaryJa:
        "設定同期によりカナリア重みが5%ではなく38%のまま残りました。トラフィックを再配分し、2%超の乖離を検知するアラートを追加しました。",
      tags: ["gateway", "canary", "config-drift", "P4"],
      simulated: false,
    },
  ];
}

export function buildMessages(now: number): Message[] {
  return [
    {
      id: "msg-1",
      incidentId: "inc-2481",
      author: "高橋 直樹",
      authorJa: "高橋 直樹",
      role: "customer",
      bodyEn:
        "Hello, thank you for your continued support. Since 10:00 JST, settlement lookups from our Minato warehouse portal intermittently take three to four seconds. The p95 on /v3/settlement/lookup is above 3,000ms. During the JCB batch we are seeing the Connection Pool exhaust and some requests return 504 Gateway Timeout. Please advise.",
      bodyJa:
        "いつもお世話になっております。本日10:00 JST以降、ミナト倉庫ポータルからの決済照会が断続的に3〜4秒かかっております。/v3/settlement/lookupのp95が3,000msを超えています。JCBバッチ中にはConnection Poolが枯渇し、一部リクエストが504 Gateway Timeoutを返しております。ご確認をお願いいたします。",
      at: new Date(now - 22 * MINUTE).toISOString(),
    },
    {
      id: "msg-2",
      incidentId: "inc-2481",
      author: "佐藤 美咲",
      authorJa: "佐藤 美咲",
      role: "engineer",
      bodyEn:
        "Thank you for the detailed report, Takahashi-san. We have reproduced this on our side. Redis used_memory is pinned at maxmemory, so evicted_keys is climbing while settlement lookups fall back to PostgreSQL. That fallback is what is saturating the Connection Pool. We are enabling client-side caching for the top three hot keys now and will confirm p95 recovery within ten minutes.",
      bodyJa:
        "高橋様、詳細なご連絡をありがとうございます。こちらでも再現を確認いたしました。Redisのused_memoryがmaxmemoryに張り付いているためevicted_keysが増加し、決済照会がPostgreSQLへフォールバックしています。このフォールバックがConnection Poolを飽和させています。現在、上位3つのホットキーにクライアントサイドキャッシュを有効化しており、10分以内にp95の回復を確認いたします。",
      at: new Date(now - 14 * MINUTE).toISOString(),
    },
    {
      id: "msg-3",
      incidentId: "inc-2481",
      author: "KizunaOps Copilot",
      authorJa: "KizunaOps コパイロット",
      role: "copilot",
      bodyEn:
        "Runbook RB-CACHE-03 retrieved. Eviction pressure, not node failure, is the probable root cause. Recommended: raise maxmemory by 15% with a recorded rollback value, isolate settlement keys under noeviction, and watch pool checkout wait return below 5ms.",
      bodyJa:
        "ランブックRB-CACHE-03を参照しました。ノード障害ではなく削除圧力が根本原因の可能性が高いです。推奨対応：ロールバック値を記録した上でmaxmemoryを15%引き上げ、決済キーをnoevictionで分離し、プールチェックアウト待機が5ms未満に戻ることを確認してください。",
      at: new Date(now - 9 * MINUTE).toISOString(),
    },
    {
      id: "msg-4",
      incidentId: "inc-2479",
      author: "Sakura Foods 決済システム部",
      authorJa: "Sakura Foods 決済システム部",
      role: "customer",
      bodyEn:
        "At 05:12 UTC our authorization traffic began receiving 504 Gateway Timeout from the Japan Payment Relay. Roughly 6% of JCB authorizations failed during the batch window. Our reconciliation file now shows a delta of four transactions.",
      bodyJa:
        "05:12 UTCより、決済認証トラフィックで日本決済リレーから504 Gateway Timeoutが発生しております。バッチ時間帯のJCB認証の約6%が失敗しました。照合ファイルでは4件の差分が発生しております。",
      at: new Date(now - 5 * HOUR).toISOString(),
    },
    {
      id: "msg-5",
      incidentId: "inc-2479",
      author: "田中 健太",
      authorJa: "田中 健太",
      role: "engineer",
      bodyEn:
        "The acquirer circuit breaker was open: JCB p95 held at 1,240ms for six minutes. We froze the retry budget so the pool could drain, reset the breaker on a 5% canary, and replayed the dead-letter queue through the idempotent consumer. The four transactions are settled and the reconciliation delta is zero.",
      bodyJa:
        "アクワイアラのサーキットブレーカーが開いており、JCBのp95が6分間1,240msで推移しておりました。再試行バジェットを凍結してプールを排出し、5%カナリアでブレーカーをリセット、デッドレターキューを冪等コンシューマ経由で再処理しました。4件の決済は完了し、照合差分はゼロです。",
      at: new Date(now - 178 * MINUTE).toISOString(),
    },
    {
      id: "msg-6",
      incidentId: "inc-2476",
      author: "Northwind Logistics IT",
      authorJa: "Northwind Logistics IT",
      role: "customer",
      bodyEn:
        "Since the November key rotation, users in our Osaka office are asked to sign in again every 30 minutes. The refresh endpoint returns 401 with ERR_SSL_VERSION_OR_CIPHER_MISMATCH in the gateway logs, though our TLS configuration has not changed.",
      bodyJa:
        "11月のキーローテーション以降、大阪オフィスのユーザーが30分ごとに再サインインを求められています。ゲートウェイログにはERR_SSL_VERSION_OR_CIPHER_MISMATCHとともに401が記録されていますが、当社のTLS設定は変更しておりません。",
      at: new Date(now - 3 * HOUR).toISOString(),
    },
    {
      id: "msg-7",
      incidentId: "inc-2470",
      author: "Kizuna SRE on-call",
      authorJa: "Kizuna SRE オンコール",
      role: "engineer",
      bodyEn:
        "Primary disk hit 100% and WAL replay on the standby stalled, so promotion did not complete. We reclaimed 420GB of stale WAL archives, re-ran the Failover, and recycled the Connection Pool. Replication lag has held at zero for 20 minutes.",
      bodyJa:
        "プライマリのディスク使用率が100%となり、スタンバイのWAL再生が停止したため昇格が完了しませんでした。古いWALアーカイブを420GB解放し、Failoverを再実行してConnection Poolを再構築しました。レプリケーション遅延は20分間ゼロで推移しています。",
      at: new Date(now - 26 * HOUR).toISOString(),
    },
    {
      id: "msg-8",
      incidentId: "inc-2465",
      author: "山本 遥",
      authorJa: "山本 遥",
      role: "engineer",
      bodyEn:
        "Config sync wrote canary_weight: 38 to the gateway fleet. Rolled the value back to 5%, purged the route cache, and added drift detection that pages when variance exceeds 2%.",
      bodyJa:
        "設定同期によりゲートウェイ群へcanary_weight: 38が書き込まれました。5%へ戻し、ルートキャッシュを purge し、乖離が2%を超えた場合に通知するドリフト検知を追加しました。",
      at: new Date(now - 69 * HOUR).toISOString(),
    },
  ];
}

export function buildAudit(now: number): AuditEvent[] {
  return [
    {
      id: "aud-1091",
      at: new Date(now - 2 * MINUTE).toISOString(),
      actor: "佐藤 美咲",
      action: "translation.viewed",
      target: "KZO-2481",
      detail: "Split-diff opened; 6 protected glossary terms verified across EN/JA.",
      kind: "translation",
    },
    {
      id: "aud-1090",
      at: new Date(now - 9 * MINUTE).toISOString(),
      actor: "KizunaOps Copilot",
      action: "copilot.analysis",
      target: "KZO-2481",
      detail: "RB-CACHE-03 cited (relevance 0.94); root cause: eviction pressure.",
      kind: "copilot",
    },
    {
      id: "aud-1089",
      at: new Date(now - 14 * MINUTE).toISOString(),
      actor: "佐藤 美咲",
      action: "incident.status_changed",
      target: "KZO-2481",
      detail: "open → mitigating; client-side caching enabled for hot keys.",
      kind: "incident",
    },
    {
      id: "aud-1088",
      at: new Date(now - 22 * MINUTE).toISOString(),
      actor: "Intake Automation",
      action: "incident.created",
      target: "KZO-2481",
      detail: "P2 created from Minato Trading portal; SLA target 60m.",
      kind: "incident",
    },
    {
      id: "aud-1087",
      at: new Date(now - 173 * MINUTE).toISOString(),
      actor: "田中 健太",
      action: "incident.resolved",
      target: "KZO-2479",
      detail: "Reconciliation delta zero; settlement batch archived.",
      kind: "incident",
    },
    {
      id: "aud-1086",
      at: new Date(now - 181 * MINUTE).toISOString(),
      actor: "田中 健太",
      action: "simulation.breaker_reset",
      target: "japan-payment-relay",
      detail: "Acquirer breaker reset on 5% canary after retry budget freeze.",
      kind: "simulation",
    },
    {
      id: "aud-1085",
      at: new Date(now - 26 * HOUR).toISOString(),
      actor: "Marcus Oyelaran",
      action: "incident.failover_completed",
      target: "KZO-2470",
      detail: "Replica promoted; WAL replay resumed; pool recycled.",
      kind: "incident",
    },
    {
      id: "aud-1084",
      at: new Date(now - 28 * HOUR).toISOString(),
      actor: "Glossary Guard",
      action: "glossary.lock_verified",
      target: "RB-DATA-02",
      detail: "Failover, Connection Pool, replication lag preserved in JA draft.",
      kind: "translation",
    },
    {
      id: "aud-1083",
      at: new Date(now - 3 * DAY).toISOString(),
      actor: "山本 遥",
      action: "gateway.canary_rebalanced",
      target: "api-gateway",
      detail: "canary_weight 38 → 5; drift detection threshold set to 2%.",
      kind: "system",
    },
  ];
}

export function buildTelemetry(now: number): TelemetryPoint[] {
  const baseline = [31, 26, 34, 29, 22, 19, 24, 21, 18, 23, 17, 15, 19, 16];
  const sla = [96.1, 97.4, 95.2, 96.8, 98.1, 98.6, 97.2, 98.4, 99.1, 98.2, 99.3, 99.5, 98.7, 99.2];
  const citation = [91.2, 92.8, 90.4, 93.1, 94.6, 95.2, 94.1, 95.8, 96.4, 95.9, 97.1, 97.4, 96.8, 97.6];
  const volume = [42, 38, 51, 47, 33, 29, 36, 31, 27, 34, 26, 21, 28, 24];

  return Array.from({ length: 14 }, (_, index) => {
    const dayOffset = 13 - index;
    return {
      day: new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" }).format(
        new Date(now - dayOffset * DAY),
      ),
      mttrMinutes: baseline[index] ?? 0,
      slaCompliance: sla[index] ?? 0,
      citationAccuracy: citation[index] ?? 0,
      incidents: volume[index] ?? 0,
    };
  });
}

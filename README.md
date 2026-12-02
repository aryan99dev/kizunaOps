<div align="center">
  <img src="./public/brand/kizuna-hero.svg" alt="KizunaOps — one operating picture for English and Japanese shifts" width="100%" />
</div>

<br />

<div align="center">

![Next.js](https://img.shields.io/badge/Next.js-16.5-09090B?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19.3-09090B?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-09090B?style=flat-square&logo=typescript&logoColor=3178C6)
![Tailwind](https://img.shields.io/badge/Tailwind-v4-09090B?style=flat-square&logo=tailwindcss&logoColor=38BDF8)
![GSAP](https://img.shields.io/badge/GSAP-3.15-09090B?style=flat-square&logo=greensock&logoColor=88CE02)
![Postgres](https://img.shields.io/badge/PostgreSQL-pgvector-09090B?style=flat-square&logo=postgresql&logoColor=4169E1)
![Tests](https://img.shields.io/badge/tests-27%20passing-10B981?style=flat-square&logo=vitest&logoColor=white)
![Status](https://img.shields.io/badge/build-passing-10B981?style=flat-square)

**An AI-assisted, bilingual (EN ↔ JA) IT operations and helpdesk command center for the teams that keep enterprise integrations alive at 3 a.m.**

[The problem](#the-317-am-problem) · [How it works](#how-it-actually-works) · [Stack](#stack) · [Run it](#run-it) · [API](#api-surface) · [Trade-offs](#decisions-and-trade-offs)

</div>

---

## The 3:17 a.m. problem

A payment gateway in Tokyo starts returning `504 Gateway Timeout`. The customer writes in Japanese, politely, at length. The on-call engineer reads English faster, files the ticket in English, and the resolution goes back through a machine translator that renders **Connection Pool** as "connection pool" (fine), **Failover** as "failure over" (not fine), and **Pod CrashLoopBackOff** as something no one has ever said out loud.

Three things break at once:

1. **The clock.** A P1 has fifteen minutes. The countdown lives in a different tab from the conversation, and nobody notices it crossed zero until the postmortem.
2. **The vocabulary.** Infrastructure terms are load-bearing. Losing one during translation turns a precise fix into a guess, and support teams quietly stop trusting the translated ticket.
3. **The context.** The runbook passage that explains the outage is in a PDF. The evidence is in a log tail. The customer's actual words are in a third place. The engineer reassembles all of it by hand, under time pressure, twice — once in each language.

KizunaOps is the screen I wanted during those shifts: one operating picture where the topology, the bilingual thread, the runbook evidence and the SLA clock are the same object, not four tabs.

> **絆 (kizuna)** — a bond, a connection. The thing between services, and between the people supporting them.

---

## What it does

Four workspaces, one live ledger. Every panel reads the same incident state, so a simulation in the topology is instantly a ticket in the queue and an entry in the audit trail.

| Workspace | What you get |
| --- | --- |
| **Command Overview** | Bento KPIs (MTTR, SLA compliance, citation accuracy, uptime), a live topology preview, active queue with ticking SLA timers, and a bilingual signal panel showing the latest EN/JA exchange side by side. |
| **Service Topology** | A React Flow mesh of five enterprise services with dependency edges, latency sparklines, per-node health, an inspector for region/owner/replicas/dependencies, and GSAP-driven edge flow. |
| **Triage Desk** | Three panes: filterable queue with `hh:mm:ss` SLA countdowns, the conversation in English / 日本語 / Split Diff with protected terms locked, and a right rail of impact metadata, authentic endpoint logs and resolution controls. |
| **Ops Telemetry** | Recharts MTTR and SLA/citation trends, plus a searchable, append-only audit trail of every simulation, status change, translation and copilot retrieval. |

The **Runbook Copilot** drawer opens over any ticket: probable root cause in both languages, ranked citations into the runbook corpus, copyable remediation commands, and a one-click bilingual resolution reply with its protected terms verified.

Press **`S`** anywhere to simulate an incident. Press **`Esc`** to dismiss overlays.

---

## How it actually works

### 1. One ledger, two runtimes

`src/lib/store.ts` owns a single canonical `StoreState` — services, incidents, messages, audit, telemetry — held on `globalThis` so it survives hot reloads. `src/app/page.tsx` awaits `getSnapshot()` and server-renders the first paint with real data. Every mutation from the client is a `fetch` that returns the full next snapshot; the provider swaps it in. No optimistic illusions, no split-brain.

With no `DATABASE_URL`, that's the whole system: `npm run dev` and you're in. With one, `src/lib/persistence.ts` attaches a Postgres audit mirror, appends new audit events as they happen, and reports `persistence: "postgres"` in `/api/health`. If the connection fails, it degrades to memory and logs once — startup never blocks on infrastructure.

### 2. Simulation that behaves like an outage

`src/lib/incident-simulator.ts` holds four failure modes, each grounded in a real pattern:

| Scenario | Fault injected | Cascade |
| --- | --- | --- |
| `jpr-acquirer-timeout` | JCB acquirer p95 breaches 800ms, breaker opens, relay returns `504` | API Gateway degrades |
| `gateway-cipher-mismatch` | Certificate rotation drops TLS 1.2 ciphers, `ERR_SSL_VERSION_OR_CIPHER_MISMATCH` | Auth Service degrades |
| `redis-pool-exhaustion` | `maxmemory` pressure, evictions, pool checkout stalls | none |
| `postgres-promotion-stall` | WAL volume saturation, promotion stalls, too many clients | Payment Relay + Auth degrade |

Each run degrades the right node, appends a latency point to its sparkline, creates a correctly-numbered P1/P2 with the matching SLA target, seeds the customer's bilingual intake message, and writes two audit events. Resolving the last active ticket for a service restores that service to healthy.

### 3. The glossary engine is not decoration

<div align="center">
  <img src="./public/brand/kizuna-glossary.svg" alt="English and Japanese support text with locked technical terms" width="100%" />
</div>

`src/lib/glossary-engine.ts` treats infrastructure vocabulary as protected data:

```text
mask → [[TERM_n]] placeholders → translate → restore → verify
```

- Latin terms match with alphanumeric lookarounds, so `Failover` does not fire inside `FailoverNode` and `p95` does not fire inside `p950`. Japanese surfaces match directly.
- `verifyProtectedTerms()` diffs the source against the translation and names anything that was dropped. `protectedTermCoverage()` turns that into the percentage shown in the UI.
- The thread renders each match as a locked mark with a definition tooltip; Split Diff aligns sentences and annotates the terms they share.

### 4. Copilot: retrieval first, prose second

There is no model call in this demo, and that is deliberate. `src/lib/copilot.ts` selects the runbook by service, scores its three sections (`0.94 / 0.82 / 0.71` plus term overlap), surfaces the exact passage it used, and composes remediation steps and a bilingual reply from grounded templates.

The reply generator writes the English body, then the Japanese body, then runs `verifyProtectedTerms()` over its own output. If a locked term went missing, it appends a 「技術用語（原文保持）」 line. That's a trust property you can test — and we do.

### 5. SLA math you can reason about

```text
deadline      = createdAt + severity target   (P1 15m · P2 60m · P3 4h · P4 24h)
urgency       = calm → watch → warning → critical → breached
resolved met  = resolvedAt ≤ deadline
```

`src/lib/sla.ts` is pure and returns remaining time, elapsed ratio, countdown label and breach state. `src/hooks/use-sla-timer.ts` reads a single provider clock seeded from the server snapshot, so the server and client render the same second and hydration stays quiet.

### 6. Motion with a job

Every animation is `useGSAP` scoped and reversible, gated behind `prefers-reduced-motion`:

- **Entrance** — command bar, bento tiles, queue and drawer rise `y: 14` with `0.04s` stagger on `power3.out`.
- **Topology** — dependency edges animate `strokeDashoffset`; a simulated failure pulses the node and drives its border into the crimson alert state.
- **Ticket arrival** — the auto-created P1 slides into the queue as the queue's count changes.
- **Drawer / diff** — `expo.out` slide-over with a backdrop blur, and a per-message stagger when switching EN ↔ JA ↔ Split.
- **Counters** — MTTR, SLA %, citation accuracy and uptime animate through `gsap.to` with rounding on every metric update.

---

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | **Next.js 16.5** (App Router, Turbopack, standalone output) | Server-rendered first paint plus route handlers in one deployable. |
| Language | **TypeScript strict** (`noUncheckedIndexedAccess`, zero `any`) | Domain shapes live in `src/lib/types.ts`; every route and fixture agrees with them. |
| UI | **Tailwind CSS v4**, shadcn-style primitives on **Radix** | Tokens in `@theme`, no config file, accessible tabs/tooltip/dialog underneath. |
| Motion | **GSAP 3.15 + @gsap/react** | Context-scoped cleanup, one easing language across the product. |
| Topology | **@xyflow/react 12** | Custom nodes and edges without fighting the canvas. |
| Charts | **Recharts 2.15** | Area and line series styled to the obsidian system, not default SaaS chrome. |
| State | React context + typed snapshot swaps | One ledger, no cache invalidation puzzle. |
| Persistence | In-memory canonical; **PostgreSQL 16 + pgvector** audit mirror | Demo runs with zero infrastructure; production gets an immutable trail. |
| Cache | **Redis 7** in Compose | Provisioned for SLA fan-out; the current build doesn't read it yet (see limits). |
| Tests | **Vitest 3** | 27 tests over glossary, SLA, simulation, retrieval and store lifecycle. |
| Delivery | **Docker multi-stage**, Compose, GitHub Actions | Non-root standalone image, healthchecked services, CI on every push. |

---

## Run it

**Zero infrastructure** — the full demo, including simulations, copilot and audit:

```bash
npm install
npm run dev
# http://localhost:3000
```

**With Postgres + Redis** — adds the audit mirror:

```bash
docker compose up -d --build
# app on :3000, Postgres healthy, Redis healthy
```

**Checks**

```bash
npm run typecheck   # strict TS, no emit
npm test            # 27 tests / 5 suites
npm run build       # production build
```

**Optional environment** (see `.env.example`)

| Variable | Effect |
| --- | --- |
| `DATABASE_URL` | Mirrors the audit trail into `audit_events`; falls back to memory on failure. |
| `REDIS_URL` | Reserved for SLA event fan-out. Unused by the current build. |

---

## Architecture

```text
┌─────────────────────────────── Browser ───────────────────────────────┐
│  Workspace shell  ──  Command bar (health · clock · simulate)          │
│      │                                                                │
│      ├── Overview        (bento KPIs · topology preview · queue)       │
│      ├── Topology        React Flow + GSAP edge flow + inspector       │
│      ├── Triage          queue · EN/JA/Split thread · impact panel     │
│      ├── Telemetry       Recharts + searchable audit trail             │
│      └── Copilot drawer  citations · commands · bilingual draft        │
│                                                                       │
│  KizunaProvider: one snapshot, typed actions, shared clock             │
└───────────────────────────────┬───────────────────────────────────────┘
                                │ fetch (snapshot in / snapshot out)
┌───────────────────────────────▼───────────────────────────────────────┐
│  Next.js route handlers                                                │
│  /api/state · /api/incidents · /api/incidents/[id] · /api/incidents/   │
│  simulate · /api/copilot · /api/audit · /api/telemetry · /api/health   │
│                                                                       │
│  store.ts ── seeded ledger on globalThis (survives HMR)               │
│    ├── incident-simulator.ts   scenarios + cascade + auto ticket       │
│    ├── glossary-engine.ts      mask / restore / verify / align         │
│    ├── copilot.ts              retrieval + remediation + draft         │
│    ├── sla.ts                  deadline math + urgency                 │
│    ├── telemetry.ts            MTTR, compliance, coverage              │
│    └── persistence.ts          optional Postgres audit mirror          │
└───────────────────────────────┬───────────────────────────────────────┘
                                │ DATABASE_URL (optional)
                       ┌────────▼────────┐      ┌──────────────┐
                       │ PostgreSQL 16   │      │ Redis 7      │
                       │ + pgvector      │      │ (provisioned)│
                       └─────────────────┘      └──────────────┘
```

### Project shape

```text
src/
├── app/                 layout, page, globals.css, 8 route handlers
├── components/          workspace, command bar, 4 views, copilot drawer
│   ├── topology/        flow-node, flow-edge, topology-canvas
│   ├── triage/          ticket-queue, conversation-thread, impact-panel
│   ├── providers/       KizunaProvider + shared clock
│   └── ui/              button, badge, tabs, tooltip
├── lib/                 types, seed, store, persistence, glossary-engine,
│                        sla, incident-simulator, copilot, telemetry, animations
└── hooks/               use-sla-timer, use-kizuna
tests/                   glossary · sla · simulator · copilot · store
```

---

## API surface

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness, uptime, persistence mode. Used by container healthchecks. |
| `GET` | `/api/state` | Full command-center snapshot. |
| `GET` | `/api/incidents` | Filter by `severity`, `status` (`active` supported), `serviceId`, `q`. |
| `GET` | `/api/incidents/[id]` | Thread for one incident. |
| `PATCH` | `/api/incidents/[id]` | `status` transition (`open`/`mitigating`/`monitoring`/`resolved`). |
| `POST` | `/api/incidents/simulate` | Inject the next failure scenario; returns the new snapshot. |
| `GET` | `/api/copilot?incidentId=` | Root cause, ranked citations, remediation steps. |
| `POST` | `/api/copilot` | Generate the bilingual resolution draft. |
| `GET` | `/api/audit` | Search events by `q` and `kind`. |
| `GET` | `/api/telemetry` | KPI series and derived metrics. |

---

## Design system

| Token | Value | Use |
| --- | --- | --- |
| Canvas | `#09090B` | Page background, dot grid substrate |
| Surface 1 / 2 | `#111114` / `#16161A` | Panels, elevated rows |
| Hairline | `rgba(255,255,255,0.08)` | Every border, 1px, no shadows for structure |
| Healthy | `#10B981` | Nominal nodes, SLA held |
| Warning | `#F59E0B` | SLA pressure, degraded services |
| Critical | `#EF4444` | P1, outage, breach |
| Grounded | `#6366F1` | Copilot citations, locked terms |

**Plus Jakarta Sans** carries the interface with `-0.02em` heading tracking; **JetBrains Mono** carries every latency, status code, countdown and log line with tabular numerals. Accents are signals, never decoration. Motion tokens: `0.18s` micro, `0.32s` panel, `0.52s` sequence.

---

## Decisions and trade-offs

**Why not just call an LLM?**
Trust. A helpdesk that invents a remediation step during a payment outage is worse than no helpdesk. The copilot is deterministic and citation-first: every claim points at a runbook section, and every bilingual draft is verified against the glossary. The retrieval interface is deliberately narrow — swapping in a model with the same `CopilotAnalysis` contract is straightforward, and the citations stay the audit boundary.

**Why is state in memory?**
The demo has to work in one command with no cloud account, no migrations, no seed script. `globalThis` keeps it alive across hot reloads. Postgres gets the part that actually needs durability — the audit trail — without turning the exercise into an ORM project.

**Why does the queue use a shared clock instead of per-component timers?**
Timers are where SSR apps go to hydration-hell. One provider clock seeded from the server snapshot gives every countdown the same second, one interval, and a clean teardown.

**Why lock terms at all?**
Because `Failover` and `フェイルオーバー` are not synonyms you can rephrase freely in a postmortem. The mask/restore round trip is testable, and the verification step makes silent omission a failing test rather than a support incident.

---

## Testing and what's verified

```text
tests/glossary-engine.test.ts   8   masking, boundaries, verification, alignment
tests/sla.test.ts               7   deadlines, urgency thresholds, breach, resolution
tests/incident-simulator.test.ts 4  cascade, ticket numbering, scenario cycling
tests/copilot.test.ts           5   runbook routing, ranking, glossary-safe drafts
tests/store.test.ts             3   auto-create → resolve → restore → audit
──────────────────────────────────
27 passing
```

Also verified by hand:

- `npm run build` clean on Next 16.5 (Turbopack, standalone).
- Dev server: `/api/state`, simulate (`201`), copilot, draft, resolve, audit search, filtered incidents, telemetry all return the expected payloads.
- `docker compose up -d --build`: app, Postgres and Redis all healthy; `/api/health` reports `persistence: "postgres"`; four audit rows landed in `audit_events` after one simulation, one analysis and one draft.

**Not verified:** the interface has not been reviewed in a browser, so visual layout and motion are unconfirmed. That's the first thing I'd check before showing it to anyone.

---

## Known limits

- **Synthetic data only.** No APM, pager or ticketing integration. The topology is the fixture, not a live Prometheus scrape.
- **Copilot is retrieval + templates,** not a language model. Confidence is a curated retrieval score, not a calibrated probability.
- **Redis is provisioned, not wired.** SLA fan-out and streaming are designed for it, but the build reads the in-memory ledger.
- **Postgres stores the audit mirror only.** Incidents and messages reset when the process restarts; the audit table persists.
- **Single-tenant.** No auth, RBAC or per-customer isolation. The engineer identity is a display value.
- **No screenshots in this README.** The animated SVGs are real; the app itself should be seen running.

---

## What I'd build next

1. **Real retrieval** — embed the twelve runbook sections into `runbook_embeddings` (the pgvector table and index already exist) and keep the same citation contract.
2. **Streaming telemetry** — Redis pub/sub feeding the topology, so latency moves without a refresh and simulations can run from a worker.
3. **Multi-shift handoff** — a persisted shift object with unresolved risks, so the 09:00 JST team inherits more than a Slack scroll.

---

<div align="center">
  <sub>Built for the people who read the logs in two languages. · <span lang="ja">二つの言語でログを読むチームのために。</span></sub>
</div>

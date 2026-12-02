# AGENT_SKILLS.md

Operational memory for KizunaOps. **Read this file at the start of every turn before touching code.**

## 1. Active Skills Inventory

Skills are hydrated in both `.agents/skills/` (universal) and `.claude/skills/` (Claude-compatible).

| Skill | Path | Trigger rule |
| --- | --- | --- |
| `frontend-design` | `.agents/skills/frontend-design` | Any visual build or UI critique; typography, hierarchy, surface craft. |
| `awwwards-design` | `.agents/skills/awwwards-design` | Judging or crafting site-of-the-day caliber layout, restraint, editorial precision. |
| `web-design-guidelines` | `.agents/skills/web-design-guidelines` | Accessibility, contrast, focus order, motion preference review. |
| `vercel-react-best-practices` | `.agents/skills/vercel-react-best-practices` | React/Next data flow, client boundaries, memoization, effect hygiene. |
| `ui-ux-pro-max` | `.agents/skills/ui-ux-pro-max` | Interaction design, IA, keyboard flows, empty/pending/error states. |
| `gsap-animation` | `.agents/skills/gsap-animation` | Any timeline, stagger, SVG dash flow, counter animation. |
| `gsap` | `.agents/skills/gsap` | GSAP API semantics: timeline nesting, plugins, revert, perf. |
| `nextjs` | `.agents/skills/nextjs` | App Router pages, route handlers, caching, standalone build. |
| `typescript` | `.agents/skills/typescript` | Strict typing, discriminated unions, generics, removing `any`. |
| `tailwindcss` | `.agents/skills/tailwindcss` | Tokens, `@theme`, arbitrary values, utility composition. |
| `devops` | `.agents/skills/devops` | CI, containers, compose parity, health checks, release safety. |
| `docker` | `.agents/skills/docker` | Dockerfiles, Compose services, image size, daemon troubleshooting. |
| `codebase-memory` | `.agents/skills/codebase-memory` | Session start and every file create/rename/delete (update the map below). |
| `token-saving` | `.agents/skills/token-saving` | Every turn: targeted reads, diff-first output, no file dumps. |
| `early-response` | `.agents/skills/early-response` | Every new prompt: tool call first, no preamble. |

## 2. Installed Tools & Environment State

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | v24.6.0 | ESM, Next 16.5.0, React 19.3.1 |
| npm | 11.8.0 | `--no-audit --no-fund` for CI-speed installs |
| Git | 2.56.1.windows.2 | MINGW64 bash shell |
| Docker | 29.10.1 (Desktop 4.101.0) | Installed via `winget`, daemon **live**, no reboot required |
| Docker Compose | v5.8.1 | `docker compose up -d --build` |
| Host OS | Windows 11 (MINGW64_NT-10.0-26300) | POSIX syntax in all shell calls |

Runtime modes: `npm run dev` boots with **zero infrastructure** (in-memory state). Compose adds Postgres 16 + pgvector and Redis 7; when `DATABASE_URL` resolves, the audit trail is mirrored to `audit_events` and `persistence` reports `postgres`. Any connection failure degrades to memory without blocking startup.

## 3. Token-Saving & Early-Response Protocol

- First action on turn 1 is a tool call. Zero preamble, zero "here's my plan" recap.
- Search with `code_search`, then read a line window with `read_files { offset, limit }`. Never dump a whole file.
- Batch independent reads/searches in one call.
- Report file paths + intent, not full file bodies.
- Ask only when a genuinely blocking ambiguity exists; otherwise decide and state the assumption.

## 4. Live Codebase Map

```
KizunaOPS/
├── AGENT_SKILLS.md              memory + codebase index (this file)
├── AGENTS.md / CLAUDE.md        load AGENT_SKILLS.md first
├── README.md                    product narrative, mechanics, trade-offs
├── public/brand/                animated hero + glossary SVGs for the README
├── Dockerfile                   multi-stage standalone image, non-root
├── docker-compose.yml           app + pgvector + redis, healthchecks
├── .github/workflows/ci.yml     install → typecheck → test → build
├── src/app/
│   ├── layout.tsx               fonts, metadata, dark canvas
│   ├── page.tsx                 server entry → Workspace with seeded snapshot
│   ├── globals.css              Tailwind v4 @theme tokens, dot grid, scrollbars
│   └── api/
│       ├── health/route.ts          liveness + persistence mode
│       ├── state/route.ts           full snapshot
│       ├── incidents/route.ts       GET list (severity/status/q filters)
│       ├── incidents/[id]/route.ts  PATCH resolve/reassign
│       ├── incidents/simulate/route.ts  POST trigger outage cascade
│       ├── copilot/route.ts         GET analysis, POST bilingual reply
│       ├── audit/route.ts           GET searchable audit trail
│       └── telemetry/route.ts       GET KPI series + computed metrics
├── src/lib/
│   ├── types.ts                 domain contracts (strict, no any)
│   ├── seed.ts                  enterprise fixtures (services, tickets, runbooks)
│   ├── store.ts                 global in-memory repository + mutations
│   ├── persistence.ts           optional Postgres audit mirror
│   ├── glossary-engine.ts       protected-term masking, highlighting, diff align
│   ├── sla.ts                   deadline math, countdown formatting, thresholds
│   ├── incident-simulator.ts    scenario cascade + auto ticket generation
│   ├── copilot.ts               retrieval over runbooks + bilingual reply writer
│   ├── telemetry.ts             KPI derivation, sparkline helpers
│   ├── animations.ts            GSAP easing/duration tokens + reduced-motion gate
│   └── utils.ts                 cn(), clamp(), deterministic RNG
├── src/hooks/
│   ├── use-sla-timer.ts         ticking clock + SLA state
│   └── use-kizuna.ts            context consumer
├── src/components/
│   ├── glossary-text.tsx         inline glossary marks for summaries
│   ├── providers/kizuna-provider.tsx   client store, actions, optimistic snapshot swap
│   ├── workspace.tsx            workspace switch + GSAP entrance choreography
│   ├── command-bar.tsx          health pulse, nav, simulate trigger
│   ├── overview-view.tsx        bento KPIs, topology preview, queue digest
│   ├── topology-view.tsx        React Flow canvas
│   ├── topology/flow-node.tsx   service node: status, latency, sparkline
│   ├── topology/flow-edge.tsx   GSAP strokeDashoffset dependency flow
│   ├── triage-view.tsx          3-pane triage workspace
│   ├── triage/ticket-queue.tsx  filters + live SLA countdown
│   ├── triage/conversation-thread.tsx  EN/JA/split-diff + glossary marks
│   ├── triage/impact-panel.tsx  impact metadata, logs, resolution controls
│   ├── copilot-drawer.tsx       runbook copilot, citations, bilingual draft
│   ├── telemetry-view.tsx       Recharts KPIs + audit log
│   └── ui/                      button, badge, tabs, tooltip, scroll-area
└── tests/                       glossary, SLA, simulator, copilot, store
```

## 5. Verified State

`npm run typecheck` clean · `npm test` 27/27 · `npm run build` (Next 16.5 Turbopack) clean · API smoke: state, simulate, copilot, draft, resolve, audit, telemetry · `docker compose up -d --build` healthy with `persistence: postgres`; PG audit mirror confirmed (4 rows after one simulation + analysis + draft) · UI not visually inspected.

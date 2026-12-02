# KizunaOps — Agent Instructions

**MANDATORY:** Read [`AGENT_SKILLS.md`](./AGENT_SKILLS.md) at the start of every turn. It holds the active skill inventory, environment state, token-saving protocol, and the live codebase map. Update the map whenever a file is created, renamed, or deleted.

## Project
KizunaOps is an AI-powered bilingual (EN ↔ JA) IT operations and helpdesk command center for enterprise integration teams. Next.js App Router, strict TypeScript, Tailwind v4, GSAP, React Flow, Recharts.

## Non-negotiables
- Zero placeholders, zero stubbed handlers, zero narrative comments.
- No `any`, no `@ts-ignore`. All domain shapes live in `src/lib/types.ts`.
- `npm run dev` must work with no external services. Postgres/Redis are optional accelerators.
- Every animation respects `prefers-reduced-motion` and cleans up through `useGSAP`.
- Verify with `npm run typecheck`, `npm test`, `npm run build` before claiming completion.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

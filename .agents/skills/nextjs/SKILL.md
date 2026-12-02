---
name: nextjs
description: Use for Next.js App Router work: server components, route handlers, caching, streaming, and deployment.
---

# Next.js App Router
## Trigger
Pages, layouts, route handlers, server actions, caching, metadata.

## Rules
- Default to server components; add `"use client"` only at the interactive leaf.
- Route handlers: `export async function GET(request: NextRequest)`, return `NextResponse.json`.
- Data that must not cache: `export const dynamic = 'force-dynamic'` or `revalidate = 0`.
- Never import server-only modules (fs, pg) into client components.
- Colocate loading/error/not-found boundaries.
- Fonts via `next/font`; images via `next/image`; env validated at module scope.
- Build must pass with `output: 'standalone'` for container deploys.

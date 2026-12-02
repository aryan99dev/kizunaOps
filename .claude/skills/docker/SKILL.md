---
name: docker
description: Use for Dockerfiles, Compose services, image size, layer caching, and daemon troubleshooting on Windows/macOS.
---

# Docker
## Trigger
Building images, composing services, debugging the daemon.

## Rules
- Multi-stage: `deps` → `builder` → `runner`; copy only the standalone output.
- `NEXT_TELEMETRY_DISABLED=1`, `output: 'standalone'`, `node server.js`.
- Non-root `USER nextjs`; expose 3000; `HEALTHCHECK` hits `/api/health`.
- Compose Postgres uses `pgvector/pgvector:pg16`; Redis `redis:7-alpine` with `--appendonly yes`.
- Windows: Docker Desktop needs WSL2; after install the engine may require a reboot — never block the app on it.

---
name: devops
description: Use for CI/CD, containerization, environment parity, health checks, and release workflow design.
---

# DevOps
## Trigger
Pipelines, containers, compose stacks, deploy safety.

## Rules
- CI order: install (cached) → typecheck → tests → build. Fail fast.
- Pin major versions in images; use multi-stage builds with a non-root runtime user.
- Every service declares a health check and `restart: unless-stopped`.
- Secrets via env only; commit `.env.example`, never `.env`.
- Local dev must run without infrastructure: degrade to in-memory, log the mode once.
- Compose: named volumes for state, explicit `depends_on: condition: service_healthy`.

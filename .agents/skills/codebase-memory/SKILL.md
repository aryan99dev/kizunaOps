---
name: codebase-memory
description: Use when starting or resuming work to rebuild a compact map of modules, invariants, and entry points without re-reading whole files.
---

# Codebase Memory
## Trigger
Start of every session, after any file create/rename/delete.

## Protocol
1. Read `AGENT_SKILLS.md` → `Live Codebase Map`.
2. Locate target module by index, then read only the relevant line window.
3. Record invariants you discover (data shapes, API contracts) in the map, not in prose.
4. After structural change, update the map in the same turn as the edit.
5. Never trust a remembered signature: confirm with one targeted search.

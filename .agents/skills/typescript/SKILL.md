---
name: typescript
description: Use for strict typing, discriminated unions, generics, and eliminating any/unsafe casts.
---

# TypeScript Strict
## Trigger
Types, interfaces, generics, narrowing, API contracts.

## Rules
- `strict` plus `noUncheckedIndexedAccess`; no `any`, no `@ts-ignore`.
- Model state with discriminated unions on a literal tag; exhaustive `switch` with a `never` check.
- Prefer `unknown` at boundaries and narrow with type guards.
- Use `satisfies` for literal maps that must keep narrow keys.
- Derive types from data (`typeof seed[number]`) instead of duplicating shapes.
- Readonly arrays for fixture constants; mutate via explicit copies.

---
name: tailwindcss
description: Use for Tailwind v4 styling: theme tokens, arbitrary values, container queries, and avoiding utility soup.
---

# Tailwind CSS v4
## Trigger
Styling, design tokens, responsive layout.

## Rules
- Tokens live in `@theme` inside `globals.css`; no `tailwind.config.js` needed in v4.
- Prefer semantic utilities (`bg-surface-1`, `text-dim`) mapped from CSS variables over raw hex.
- Arbitrary values only for one-off geometry: `grid-cols-[280px_1fr_320px]`.
- Extract repeated multi-utility recipes into a component or `cva` variant, not `@apply` soup.
- Dark-first: define the palette on `:root`; avoid `dark:` duplication when the product is dark-only.
- Animations: CSS for infinite ambient loops, GSAP for choreographed sequences.

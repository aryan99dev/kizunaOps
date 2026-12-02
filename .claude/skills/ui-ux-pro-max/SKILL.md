---
name: ui-ux-pro-max
description: Use when designing interactions, information architecture, accessibility, and component behavior for a dense operator-facing product.
---

# UI/UX Pro Max
## Trigger
Interaction design, layout architecture, keyboard flows, a11y review.

## Heuristics
- Operator tools: zero-click default state, scan-first hierarchy, no modal where a drawer works.
- Three-column split panes need independent scroll and one unambiguous primary action.
- Every async action shows pending, success, error, and empty states.
- Keyboard: `/` search, `Esc` dismiss overlay, `Tab` order follows visual order.
- Announce state changes with `aria-live="polite"`; timers use `role="timer"` and `tabular-nums`.
- Respect `prefers-reduced-motion` and 44px minimum touch targets.
- Tables get sticky headers, right-aligned numerics, and density toggle where useful.

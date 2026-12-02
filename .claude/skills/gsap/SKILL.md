---
name: gsap
description: Use for GSAP core API questions: timelines, tweens, ScrollTrigger, plugins, reset and kill semantics.
---

# GSAP Core
## Trigger
API-level GSAP work: timeline nesting, plugin registration, revert, performance.

## Essentials
- Register plugins once at module scope in a client module.
- `gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.4 } })`.
- `tl.from(els, { y: 14, opacity: 0, stagger: 0.04 })` — `from` needs `immediateRender: false` when nested after a delay.
- `gsap.to(obj, { value, snap: { value: 1 } })` for numeric counters driven by state.
- Prefer `gsap.context()` / `useGSAP` over manual `kill` wiring; always revert on unmount.
- `gsap.ticker.lagSmoothing(500, 33)` keeps timers honest on tab switch.

---
name: gsap-animation
description: Use when choreographing interface motion timelines, scroll sequences, SVG path animation, or stagger systems.
---

# GSAP Animation
## Trigger
Any timeline, stagger, morph, SVG dash flow, or counter animation.

## Rules
- Always `useGSAP({ scope: ref, dependencies })` from `@gsap/react`; context cleanup is automatic and mandatory.
- Easing: `power3.out` for UI, `expo.out` for overlays, `power2.inOut` for layout shifts. Never `elastic`/`bounce` on product UI.
- Durations: 0.18s micro, 0.32s panel, 0.6s walled sequence. Stagger 0.03–0.05s.
- Animate `transform` and `opacity`; avoid layout properties.
- Gate with `gsap.matchMedia()` and `(prefers-reduced-motion: no-preference)`.
- Use `gsap.quickTo` for high-frequency pointer updates instead of re-creating tweens.
- Animate SVG stroke with `strokeDasharray` + `strokeDashoffset`, never `stroke-dashoffset` in CSS simultaneously.

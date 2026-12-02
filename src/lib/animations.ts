import gsap from "gsap";

export const EASE = {
  out: "power3.out",
  expo: "expo.out",
  inOut: "power2.inOut",
} as const;

export const DURATION = {
  micro: 0.18,
  panel: 0.32,
  sequence: 0.52,
} as const;

export const STAGGER = 0.04;

export function reduceMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function entranceTimeline(scope: HTMLElement | null, selector = "[data-reveal]"): gsap.core.Timeline {
  const timeline = gsap.timeline({ defaults: { ease: EASE.out, duration: DURATION.sequence } });
  if (!scope || reduceMotion()) return timeline;

  const targets = scope.querySelectorAll<HTMLElement>(selector);
  if (targets.length === 0) return timeline;

  timeline.from(targets, {
    y: 14,
    opacity: 0,
    stagger: STAGGER,
    clearProps: "transform,opacity",
  });
  return timeline;
}

export function pulseNode(target: Element | null, onComplete?: () => void): void {
  if (!target) return;
  if (reduceMotion()) {
    onComplete?.();
    return;
  }
  gsap.killTweensOf(target);
  const timeline = gsap.timeline({ onComplete });
  timeline
    .to(target, { scale: 1.035, duration: 0.16, ease: EASE.out })
    .to(target, { scale: 1, duration: 0.24, ease: EASE.out })
    .fromTo(
      target,
      { boxShadow: "0 0 0 0 rgba(239,68,68,0.55)" },
      { boxShadow: "0 0 0 18px rgba(239,68,68,0)", duration: 0.7, ease: "power2.out" },
    );
}

export function countTo(
  element: HTMLElement | null,
  value: number,
  decimals = 0,
  duration = DURATION.panel,
): void {
  if (!element) return;
  const factor = 10 ** decimals;
  const current = Number.parseFloat(element.textContent?.replace(/[^\d.-]/g, "") ?? "0");
  if (reduceMotion()) {
    element.textContent = value.toFixed(decimals);
    return;
  }
  const proxy = { value: Number.isFinite(current) ? current : 0 };
  gsap.to(proxy, {
    value,
    duration,
    ease: EASE.out,
    onUpdate: () => {
      element.textContent = (Math.round(proxy.value * factor) / factor).toFixed(decimals);
    },
  });
}

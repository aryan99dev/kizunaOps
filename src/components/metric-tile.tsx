"use client";

import { useGSAP } from "@gsap/react";
import type { LucideIcon } from "lucide-react";
import { useRef } from "react";
import { countTo } from "@/lib/animations";
import { cn } from "@/lib/utils";
import { MiniSparkline } from "@/components/mini-sparkline";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const TONE_TEXT = {
  healthy: "text-healthy",
  warning: "text-warning",
  critical: "text-critical",
  grounded: "text-[#a5a6ff]",
  neutral: "text-ink",
} as const;

const TONE_DOT = {
  healthy: "bg-healthy",
  warning: "bg-warning",
  critical: "bg-critical",
  grounded: "bg-grounded",
  neutral: "bg-dim",
} as const;

export function MetricTile({
  label,
  value,
  decimals = 0,
  suffix,
  hint,
  tone = "neutral",
  icon: Icon,
  spark,
  delta,
}: {
  label: string;
  value: number;
  decimals?: number;
  suffix?: string;
  hint: string;
  tone?: keyof typeof TONE_TEXT;
  icon: LucideIcon;
  spark?: number[];
  delta?: string;
}) {
  const valueRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      countTo(valueRef.current, value, decimals);
    },
    { dependencies: [value, decimals] },
  );

  return (
    <section
      data-reveal
      className="group relative overflow-hidden rounded-xl border border-hairline bg-surface-1 p-4 transition-colors duration-200 hover:border-hairline-strong"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-10 size-24 rounded-full bg-white/[0.015] blur-xl transition-opacity group-hover:bg-white/[0.03]"
      />
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className={cn("size-1 rounded-full", TONE_DOT[tone])} />
          <span className="text-[10.5px] font-medium uppercase tracking-[0.13em] text-dim">{label}</span>
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" aria-label={`${label} definition`} className="text-faint transition-colors hover:text-muted">
              <Icon className="size-3.5" strokeWidth={1.6} />
            </button>
          </TooltipTrigger>
          <TooltipContent>{hint}</TooltipContent>
        </Tooltip>
      </div>

      <div className="mt-4 flex items-end justify-between gap-2">
        <div className="flex items-baseline gap-1">
          <span ref={valueRef} className={cn("numeric text-[28px] leading-none tracking-tight", TONE_TEXT[tone])}>
            {value.toFixed(decimals)}
          </span>
          {suffix && <span className="font-mono text-[10px] text-faint">{suffix}</span>}
        </div>
        {spark && spark.length > 1 && (
          <MiniSparkline values={spark} tone={tone === "neutral" ? "grounded" : tone} width={68} height={24} />
        )}
      </div>

      {delta && <p className="mt-3 font-mono text-[9.5px] tracking-[0.02em] text-faint">{delta}</p>}
    </section>
  );
}

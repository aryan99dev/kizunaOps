import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2 py-[3px] font-mono text-[10px] font-medium uppercase tracking-[0.08em]",
  {
    variants: {
      tone: {
        neutral: "border-hairline-strong bg-white/[0.04] text-muted",
        healthy: "border-healthy/30 bg-healthy/10 text-healthy",
        warning: "border-warning/35 bg-warning/10 text-warning",
        critical: "border-critical/35 bg-critical/10 text-critical",
        grounded: "border-grounded/35 bg-grounded/12 text-[#a5a6ff]",
        muted: "border-hairline bg-transparent text-dim",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export const severityTone = {
  P1: "critical",
  P2: "warning",
  P3: "grounded",
  P4: "muted",
} as const;

export const statusTone = {
  healthy: "healthy",
  degraded: "warning",
  critical: "critical",
  maintenance: "muted",
  open: "critical",
  mitigating: "warning",
  monitoring: "grounded",
  resolved: "healthy",
} as const;

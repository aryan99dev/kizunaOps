"use client";

import { useClock } from "@/components/providers/kizuna-provider";
import { computeSlaState, type SlaState } from "@/lib/sla";
import type { Incident } from "@/lib/types";

export function useNow(): number {
  return useClock();
}

export function useSlaTimer(incident: Incident | undefined, now: number): SlaState | null {
  if (!incident) return null;
  return computeSlaState(incident, now);
}

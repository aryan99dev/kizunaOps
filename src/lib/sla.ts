import type { Incident, Severity } from "@/lib/types";
import { clamp, pad } from "@/lib/utils";

export const SLA_TARGETS: Record<Severity, number> = {
  P1: 15,
  P2: 60,
  P3: 240,
  P4: 1440,
};

export type SlaUrgency = "calm" | "watch" | "warning" | "critical" | "breached" | "met";

export interface SlaState {
  deadline: number;
  remainingMs: number;
  elapsedRatio: number;
  urgency: SlaUrgency;
  label: string;
  breached: boolean;
}

export function slaDeadline(createdAt: string, targetMinutes: number): Date {
  return new Date(new Date(createdAt).getTime() + targetMinutes * 60_000);
}

export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.floor(Math.abs(remainingMs) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function computeSlaState(incident: Incident, now: number): SlaState {
  const start = new Date(incident.createdAt).getTime();
  const deadline = start + incident.slaTargetMinutes * 60_000;
  const remainingMs = deadline - now;
  const elapsedRatio = clamp((now - start) / (incident.slaTargetMinutes * 60_000), 0, 1.25);

  if (incident.status === "resolved") {
    const resolvedAt = incident.resolvedAt ? new Date(incident.resolvedAt).getTime() : now;
    const met = resolvedAt <= deadline;
    return {
      deadline,
      remainingMs: deadline - resolvedAt,
      elapsedRatio,
      urgency: met ? "met" : "breached",
      label: met ? "Met" : "Breached",
      breached: !met,
    };
  }

  const ratio = remainingMs / (incident.slaTargetMinutes * 60_000);
  const urgency: SlaUrgency = ratio <= 0 ? "breached" : ratio < 0.15 ? "critical" : ratio < 0.4 ? "warning" : ratio < 0.7 ? "watch" : "calm";

  return {
    deadline,
    remainingMs,
    elapsedRatio,
    urgency,
    label: `${remainingMs <= 0 ? "+" : ""}${formatCountdown(remainingMs)}`,
    breached: remainingMs <= 0,
  };
}

export function resolutionMinutes(incident: Incident): number | null {
  if (!incident.resolvedAt) return null;
  const ms = new Date(incident.resolvedAt).getTime() - new Date(incident.createdAt).getTime();
  return Math.round((ms / 60_000) * 10) / 10;
}

export function resolutionWithinTarget(incident: Incident): boolean | null {
  if (!incident.resolvedAt) return null;
  return new Date(incident.resolvedAt).getTime() <= slaDeadline(incident.createdAt, incident.slaTargetMinutes).getTime();
}

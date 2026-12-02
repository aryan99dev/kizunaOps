import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Mulberry32 — small deterministic PRNG so sparklines are stable across SSR and client. */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sparkline(seed: number, base: number, volatility: number, points = 24): number[] {
  const rng = createRng(seed);
  let value = base;
  return Array.from({ length: points }, () => {
    value = Math.max(base * 0.35, value + (rng() - 0.5) * volatility);
    return Math.round(value * 10) / 10;
  });
}

export function formatClock(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone,
  }).format(date);
}

export function formatDateLabel(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(new Date(iso));
}

export function relativeTime(iso: string, now: number): string {
  const deltaSeconds = Math.round((now - new Date(iso).getTime()) / 1000);
  const rounded = Math.abs(deltaSeconds);
  if (rounded < 45) return "just now";
  if (rounded < 3600) return `${Math.round(rounded / 60)}m ago`;
  if (rounded < 86400) return `${Math.round(rounded / 3600)}h ago`;
  return `${Math.round(rounded / 86400)}d ago`;
}

export function pad(value: number, width = 2): string {
  return String(Math.max(0, Math.trunc(value))).padStart(width, "0");
}

export function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

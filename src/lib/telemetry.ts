import { protectedTermCoverage } from "@/lib/glossary-engine";
import { resolutionMinutes, resolutionWithinTarget } from "@/lib/sla";
import type { Incident, Message, OpsMetrics, TelemetryPoint } from "@/lib/types";

const round = (value: number, precision = 1): number => {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
};

export function computeMetrics(
  incidents: Incident[],
  messages: Message[],
  telemetry: TelemetryPoint[],
): OpsMetrics {
  const active = incidents.filter((incident) => incident.status !== "resolved");
  const resolved = incidents.filter((incident) => incident.status === "resolved");

  const durations = resolved
    .map((incident) => resolutionMinutes(incident))
    .filter((value): value is number => value !== null);
  const mttr = durations.length > 0 ? durations.reduce((sum, value) => sum + value, 0) / durations.length : 0;

  const adherence = resolved
    .map((incident) => resolutionWithinTarget(incident))
    .filter((value): value is boolean => value !== null);
  const slaCompliance =
    adherence.length > 0
      ? (adherence.filter(Boolean).length / adherence.length) * 100
      : (telemetry[telemetry.length - 1]?.slaCompliance ?? 99.2);

  const coverages = messages
    .filter((message) => message.role !== "system")
    .map((message) => protectedTermCoverage(message.bodyEn, message.bodyJa));
  const protectedCoverage =
    coverages.length > 0 ? coverages.reduce((sum, value) => sum + value, 0) / coverages.length : 100;

  const latest = telemetry[telemetry.length - 1];

  return {
    activeIncidents: active.length,
    p1Open: active.filter((incident) => incident.severity === "P1").length,
    mttrMinutes: round(mttr, 1),
    slaCompliancePct: round(slaCompliance, 1),
    citationAccuracyPct: latest?.citationAccuracy ?? 97.6,
    uptimePct: 99.982,
    aiRetrievalMs: 196 + active.length * 9,
    protectedTermCoverage: round(protectedCoverage, 1),
  };
}

export interface SparklineGeometry {
  path: string;
  areaPath: string;
  min: number;
  max: number;
}

export function sparklineGeometry(values: number[], width = 120, height = 32): SparklineGeometry {
  if (values.length === 0) return { path: "", areaPath: "", min: 0, max: 0 };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = values.length > 1 ? width / (values.length - 1) : width;
  const points = values.map((value, index) => {
    const x = index * stepX;
    const y = height - ((value - min) / span) * (height - 4) - 2;
    return `${round(x, 2)},${round(y, 2)}`;
  });
  return {
    path: `M${points.join(" L")}`,
    areaPath: `M0,${height} L${points.join(" L")} L${width},${height} Z`,
    min,
    max,
  };
}

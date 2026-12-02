import { sparklineGeometry } from "@/lib/telemetry";
import { cn } from "@/lib/utils";

export function MiniSparkline({
  values,
  tone = "healthy",
  width = 72,
  height = 22,
  className,
}: {
  values: number[];
  tone?: "healthy" | "warning" | "critical" | "grounded";
  width?: number;
  height?: number;
  className?: string;
}) {
  const { path, areaPath } = sparklineGeometry(values.slice(-18), width, height);
  const stroke =
    tone === "critical" ? "#ef4444" : tone === "warning" ? "#f59e0b" : tone === "grounded" ? "#6366f1" : "#10b981";
  const id = `spark-${values.length}-${Math.round(values[0] ?? 0)}-${tone}`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={cn("overflow-visible", className)} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${id})`} />
      <path d={path} fill="none" stroke={stroke} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

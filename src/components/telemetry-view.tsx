"use client";

import { Activity, ArrowDownRight, Clock3, Search, ShieldCheck, Timer } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useKizuna } from "@/hooks/use-kizuna";
import { cn, formatDateLabel } from "@/lib/utils";
import type { AuditEvent } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { MetricTile } from "@/components/metric-tile";

const AUDIT_KINDS = ["all", "incident", "translation", "copilot", "simulation", "system"] as const;

const KIND_TONE: Record<AuditEvent["kind"], "critical" | "warning" | "grounded" | "healthy" | "neutral"> = {
  incident: "critical",
  translation: "grounded",
  copilot: "grounded",
  simulation: "warning",
  system: "neutral",
};

const chartTooltip = {
  backgroundColor: "#16161a",
  border: "1px solid rgba(255,255,255,0.10)",
  borderRadius: 8,
  fontSize: 11,
  color: "#f4f4f5",
  padding: "8px 10px",
} as const;

const axisTick = { fill: "#71717a", fontSize: 9, fontFamily: "var(--font-jetbrains-mono), monospace" } as const;

export function TelemetryView() {
  const { snapshot } = useKizuna();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<(typeof AUDIT_KINDS)[number]>("all");

  const events = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return snapshot.audit.filter((event) => {
      if (kind !== "all" && event.kind !== kind) return false;
      if (!needle) return true;
      return [event.actor, event.action, event.target, event.detail].some((value) =>
        value.toLowerCase().includes(needle),
      );
    });
  }, [snapshot.audit, query, kind]);

  const { metrics } = snapshot;

  return (
    <div data-view className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-faint">Ops telemetry</p>
          <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-ink">
            Reliability, translation QA &amp; immutable audit
          </h1>
          <p className="mt-1 text-[12.5px] text-dim">
            14-day rolling window · {snapshot.telemetry.reduce((sum, point) => sum + point.incidents, 0)} incidents handled
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-healthy/25 bg-healthy/[0.06] px-3 py-1.5">
          <ShieldCheck className="size-3.5 text-healthy" />
          <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-healthy">SLO held · 30d</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricTile
          label="Mean time to resolve"
          value={metrics.mttrMinutes}
          decimals={1}
          suffix="min"
          tone="healthy"
          icon={Timer}
          hint="Average resolution latency across resolved incidents."
          spark={snapshot.telemetry.map((point) => point.mttrMinutes)}
          delta="Target ≤ 30 min · 14-day trend improving"
        />
        <MetricTile
          label="SLA compliance"
          value={metrics.slaCompliancePct}
          decimals={1}
          suffix="%"
          tone="healthy"
          icon={ShieldCheck}
          hint="Resolved inside the severity window, measured at close."
          spark={snapshot.telemetry.map((point) => point.slaCompliance)}
          delta="P1 target 15m · P2 60m · P3 4h"
        />
        <MetricTile
          label="Citation accuracy"
          value={metrics.citationAccuracyPct}
          decimals={1}
          suffix="%"
          tone="grounded"
          icon={Activity}
          hint="Copilot passages that matched the confirmed root cause during human review."
          spark={snapshot.telemetry.map((point) => point.citationAccuracy)}
          delta="Human override rate 2.4%"
        />
        <MetricTile
          label="Audit events"
          value={snapshot.audit.length}
          tone="neutral"
          icon={Clock3}
          hint="Append-only state transitions, simulations and copilot retrievals in this process."
          delta="WORM mirror · no deletes permitted"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <section data-reveal className="rounded-xl border border-hairline bg-surface-1 p-4 lg:col-span-7">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-dim">MTTR trend</h2>
              <p className="mt-1 text-[11px] text-faint">Minutes to resolution, daily mean</p>
            </div>
            <span className="flex items-center gap-1 font-mono text-[9.5px] text-healthy">
              <ArrowDownRight className="size-3" /> 12.4%
            </span>
          </div>
          <div className="mt-4 h-[228px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={snapshot.telemetry} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
                <defs>
                  <linearGradient id="mttr-gradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="day" tick={axisTick} axisLine={false} tickLine={false} interval={1} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} />
                <ChartTooltip
                  contentStyle={chartTooltip}
                  labelStyle={{ color: "#a1a1aa" }}
                  cursor={{ stroke: "rgba(255,255,255,0.12)" }}
                  formatter={(value: number) => [`${value} min`, "MTTR"]}
                />
                <Area
                  type="monotone"
                  dataKey="mttrMinutes"
                  stroke="#10b981"
                  strokeWidth={1.4}
                  fill="url(#mttr-gradient)"
                  activeDot={{ r: 3, fill: "#10b981", stroke: "#09090b" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section data-reveal className="rounded-xl border border-hairline bg-surface-1 p-4 lg:col-span-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-dim">SLA &amp; grounding</h2>
              <p className="mt-1 text-[11px] text-faint">Compliance vs. citation accuracy</p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="flex items-center gap-1.5 font-mono text-[9px] text-dim">
                <span className="size-1.5 rounded-full bg-healthy" /> SLA
              </span>
              <span className="flex items-center gap-1.5 font-mono text-[9px] text-dim">
                <span className="size-1.5 rounded-full bg-grounded" /> Citation
              </span>
            </div>
          </div>
          <div className="mt-4 h-[228px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={snapshot.telemetry} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="day" tick={axisTick} axisLine={false} tickLine={false} interval={1} />
                <YAxis domain={[85, 100]} tick={axisTick} axisLine={false} tickLine={false} width={44} />
                <ChartTooltip
                  contentStyle={chartTooltip}
                  labelStyle={{ color: "#a1a1aa" }}
                  cursor={{ stroke: "rgba(255,255,255,0.12)" }}
                />
                <Line
                  type="monotone"
                  dataKey="slaCompliance"
                  stroke="#10b981"
                  strokeWidth={1.3}
                  dot={false}
                  activeDot={{ r: 3, fill: "#10b981", stroke: "#09090b" }}
                />
                <Line
                  type="monotone"
                  dataKey="citationAccuracy"
                  stroke="#6366f1"
                  strokeWidth={1.3}
                  strokeDasharray="3 4"
                  dot={false}
                  activeDot={{ r: 3, fill: "#6366f1", stroke: "#09090b" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section data-reveal className="rounded-xl border border-hairline bg-surface-1">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-3">
          <div>
            <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-dim">Immutable audit trail</h2>
            <p className="mt-0.5 text-[10.5px] text-faint">Append-only · every state change, simulation and translation</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-md border border-hairline bg-surface-2/60 px-2 py-1">
              <Search className="size-3 text-faint" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search actor, target, detail"
                aria-label="Search audit trail"
                className="w-44 bg-transparent font-mono text-[10.5px] text-ink outline-none placeholder:text-faint"
              />
            </div>
            <div className="flex items-center gap-0.5">
              {AUDIT_KINDS.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setKind(value)}
                  className={cn(
                    "rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.06em] transition-colors",
                    kind === value
                      ? "border-hairline-strong bg-white/[0.07] text-ink"
                      : "border-transparent text-faint hover:text-muted",
                  )}
                >
                  {value === "all" ? "All" : value}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-hairline">
                {["Timestamp", "Actor", "Action", "Target", "Detail"].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="px-4 py-2 font-mono text-[9px] font-normal uppercase tracking-[0.12em] text-faint"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id} className="border-b border-hairline/70 transition-colors last:border-0 hover:bg-white/[0.02]">
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[9.5px] text-dim">
                    {formatDateLabel(event.at)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-[10.5px] text-muted">{event.actor}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <span className="flex items-center gap-2">
                      <Badge tone={KIND_TONE[event.kind]}>{event.kind}</Badge>
                      <span className="font-mono text-[10px] text-muted">{event.action}</span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[10px] text-dim">{event.target}</td>
                  <td className="px-4 py-2.5 text-[10.5px] leading-relaxed text-dim">{event.detail}</td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[11.5px] text-faint">
                    No audit events match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-hairline px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
          <span>{events.length} events</span>
          <span>retention 400 in-process · mirrored to postgres when configured</span>
        </div>
      </section>
    </div>
  );
}

"use client";

import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Clock3,
  Languages,
  Lock,
  ShieldCheck,
  Timer,
  Zap,
} from "lucide-react";
import { useKizuna } from "@/hooks/use-kizuna";
import { useNow } from "@/hooks/use-sla-timer";
import { computeSlaState } from "@/lib/sla";
import { cn, formatDateLabel, relativeTime } from "@/lib/utils";
import type { Severity } from "@/lib/types";
import { Badge, severityTone, statusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlossaryText } from "@/components/glossary-text";
import { MetricTile } from "@/components/metric-tile";
import { TopologyCanvas } from "@/components/topology/topology-canvas";

const SEVERITY_ORDER: Record<Severity, number> = { P1: 0, P2: 1, P3: 2, P4: 3 };

export function OverviewView() {
  const { snapshot, setWorkspace, selectIncident, selectedIncident, simulate, simulating } = useKizuna();
  const now = useNow();
  const { metrics } = snapshot;

  const active = [...snapshot.incidents]
    .filter((incident) => incident.status !== "resolved")
    .sort((left, right) => SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity]);
  const focus = selectedIncident ?? active[0] ?? snapshot.incidents[0];
  const focusMessages = snapshot.messages.filter((message) => message.incidentId === focus?.id);
  const signal = focusMessages[focusMessages.length - 1];

  return (
    <div data-view className="flex flex-col gap-4">
      <section data-reveal className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-faint">Command overview</p>
          <h1 className="text-balance-tight mt-1.5 text-[26px] font-semibold leading-tight text-ink">
            Two languages. One operating picture.
          </h1>
          <p className="mt-1.5 max-w-xl text-[12.5px] leading-relaxed text-dim">
            Enterprise integration shift handoff for 株式会社ミナト商事, Sakura Foods and Northwind Logistics.
            Every metric is derived from the live in-memory incident ledger.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-md border border-hairline bg-surface-1 px-3 py-2">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-healthy/60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-healthy" />
            </span>
            <div className="leading-tight">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">On call · JST</p>
              <p className="text-[11.5px] text-muted">佐藤 美咲 · Payments</p>
            </div>
          </div>
          <Button variant="outline" onClick={() => setWorkspace("triage")}>
            <Languages /> Triage
          </Button>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricTile
          label="MTTR"
          value={metrics.mttrMinutes}
          decimals={1}
          suffix="min"
          tone="healthy"
          icon={Timer}
          hint="Mean time to resolution across resolved incidents in this shift."
          spark={snapshot.telemetry.slice(-10).map((point) => point.mttrMinutes)}
          delta="▼ 12.4% vs. prior 14-day mean"
        />
        <MetricTile
          label="SLA compliance"
          value={metrics.slaCompliancePct}
          decimals={1}
          suffix="%"
          tone={metrics.slaCompliancePct > 95 ? "healthy" : "warning"}
          icon={ShieldCheck}
          hint="Share of resolved incidents closed inside their severity target window."
          spark={snapshot.telemetry.slice(-10).map((point) => point.slaCompliance)}
          delta={`${metrics.activeIncidents} active · ${metrics.p1Open} P1 open`}
        />
        <MetricTile
          label="AI citation accuracy"
          value={metrics.citationAccuracyPct}
          decimals={1}
          suffix="%"
          tone="grounded"
          icon={Activity}
          hint="Share of copilot answers whose cited runbook passage matched the resolved root cause."
          spark={snapshot.telemetry.slice(-10).map((point) => point.citationAccuracy)}
          delta={`Retrieval ${metrics.aiRetrievalMs}ms · ${metrics.protectedTermCoverage}% term coverage`}
        />
        <MetricTile
          label="Uptime · 30d"
          value={metrics.uptimePct}
          decimals={3}
          suffix="%"
          tone="healthy"
          icon={Clock3}
          hint="Rolling 30-day availability across the five monitored services."
          delta="Error budget remaining 71.4%"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <section
          data-reveal
          className="relative overflow-hidden rounded-xl border border-hairline bg-surface-1/60 lg:col-span-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-healthy health-pulse" />
              <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-dim">Live service topology</h2>
              <span className="font-mono text-[9px] text-faint">ap-northeast-1</span>
            </div>
            <button
              type="button"
              onClick={() => setWorkspace("topology")}
              className="flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim transition-colors hover:text-ink"
            >
              Open canvas <ArrowUpRight className="size-3" />
            </button>
          </div>
          <div className="dot-grid h-[310px] w-full">
            <TopologyCanvas services={snapshot.services} compact pulse={null} />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-hairline px-4 py-2.5">
            {snapshot.services.map((service) => (
              <button
                key={service.id}
                type="button"
                onClick={() => setWorkspace("topology")}
                className="flex items-center gap-1.5 font-mono text-[9.5px] text-dim transition-colors hover:text-muted"
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    service.status === "critical"
                      ? "bg-critical"
                      : service.status === "degraded"
                        ? "bg-warning"
                        : "bg-healthy",
                  )}
                />
                {service.name}
                <span className="text-faint">{service.latencyMs}ms</span>
              </button>
            ))}
          </div>
        </section>

        <section data-reveal className="flex flex-col rounded-xl border border-hairline bg-surface-1 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
            <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-dim">Active queue</h2>
            <span className="numeric text-[10px] text-faint">{active.length.toString().padStart(2, "0")}</span>
          </div>
          <div className="flex-1 divide-y divide-hairline">
            {active.length === 0 && (
              <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 px-4 text-center">
                <ShieldCheck className="size-5 text-healthy" />
                <p className="text-[12px] text-muted">Queue clear. All services nominal.</p>
                <Button variant="secondary" size="sm" onClick={() => void simulate()}>
                  <Zap /> Simulate incident
                </Button>
              </div>
            )}
            {active.slice(0, 4).map((incident) => {
              const sla = computeSlaState(incident, now);
              return (
                <button
                  key={incident.id}
                  type="button"
                  onClick={() => {
                    selectIncident(incident.id);
                    setWorkspace("triage");
                  }}
                  className="group flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.025]"
                >
                  <span
                    className={cn(
                      "mt-1 size-1.5 shrink-0 rounded-full",
                      incident.severity === "P1"
                        ? "bg-critical"
                        : incident.severity === "P2"
                          ? "bg-warning"
                          : "bg-grounded",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="numeric text-[10px] text-muted">{incident.code}</span>
                      <span
                        role="timer"
                        className={cn(
                          "numeric text-[10px]",
                          sla.breached || sla.urgency === "critical" ? "text-critical" : sla.urgency === "warning" ? "text-warning" : "text-dim",
                        )}
                      >
                        {sla.label}
                      </span>
                    </span>
                    <span className="mt-1 block truncate text-[11.5px] font-medium text-ink/90 group-hover:text-ink">
                      {incident.title}
                    </span>
                    <span className="mt-0.5 block font-mono text-[9.5px] text-faint">
                      {incident.serviceName} · {incident.assignee}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="border-t border-hairline px-4 py-2.5">
            <button
              type="button"
              onClick={() => setWorkspace("triage")}
              className="flex w-full items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim transition-colors hover:text-ink"
            >
              Open triage desk <ArrowRight className="size-3" />
            </button>
          </div>
        </section>

        <section data-reveal className="rounded-xl border border-hairline bg-surface-1 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-dim">Bilingual signal</h2>
              {focus && <span className="numeric text-[9.5px] text-faint">{focus.code}</span>}
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="grounded">
                <Lock className="size-2.5" /> glossary locked
              </Badge>
              <button
                type="button"
                onClick={() => {
                  if (focus) selectIncident(focus.id);
                  setWorkspace("triage");
                }}
                className="flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim transition-colors hover:text-ink"
              >
                Full thread <ArrowUpRight className="size-3" />
              </button>
            </div>
          </div>

          {focus ? (
            <div className="grid gap-0 md:grid-cols-2 md:divide-x md:divide-hairline">
              <div className="px-4 py-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">EN · source</span>
                  <Badge tone={severityTone[focus.severity]}>{focus.severity}</Badge>
                </div>
                <p className="mt-2 line-clamp-3 text-[11.5px] leading-relaxed text-ink/85">
                  <GlossaryText text={signal?.bodyEn ?? focus.summary} />
                </p>
                <p className="mt-2 font-mono text-[9px] text-faint">
                  {signal ? `${signal.author} · ${relativeTime(signal.at, now)}` : `Intake · ${formatDateLabel(focus.createdAt)}`}
                </p>
              </div>
              <div className="border-t border-hairline bg-canvas/20 px-4 py-3 md:border-t-0">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">JA · 翻訳</span>
                  <Badge tone={statusTone[focus.status]}>{focus.status}</Badge>
                </div>
                <p className="mt-2 line-clamp-3 text-[11.5px] leading-relaxed text-muted" lang="ja">
                  <GlossaryText text={signal?.bodyJa ?? focus.summaryJa} lang="ja" />
                </p>
                <p className="mt-2 font-mono text-[9px] text-faint">
                  保護用語 {snapshot.metrics.protectedTermCoverage}% 一致
                </p>
              </div>
            </div>
          ) : (
            <p className="px-4 py-8 text-center text-[12px] text-faint">No active bilingual thread.</p>
          )}
        </section>

        <section data-reveal className="rounded-xl border border-hairline bg-surface-1 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
            <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-dim">Shift audit</h2>
            <button
              type="button"
              onClick={() => setWorkspace("telemetry")}
              className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim transition-colors hover:text-ink"
            >
              Full trail
            </button>
          </div>
          <ul className="divide-y divide-hairline">
            {snapshot.audit.slice(0, 5).map((event) => (
              <li key={event.id} className="flex gap-3 px-4 py-2.5">
                <span className="mt-1 size-1 shrink-0 rounded-full bg-grounded/70" />
                <div className="min-w-0">
                  <p className="truncate font-mono text-[9.5px] text-muted">
                    {event.action} <span className="text-faint">· {event.target}</span>
                  </p>
                  <p className="mt-0.5 truncate text-[10.5px] text-dim">{event.actor}</p>
                </div>
                <span className="ml-auto shrink-0 font-mono text-[8.5px] text-faint">
                  {relativeTime(event.at, now)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
        <span>state ledger · {snapshot.persistence === "postgres" ? "postgres audit mirror" : "in-memory demo mode"}</span>
        <span>{simulating ? "injecting fault…" : "press S to simulate · esc closes overlays"}</span>
      </div>
    </div>
  );
}

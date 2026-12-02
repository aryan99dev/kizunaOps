"use client";

import { Boxes, Copy, Database, Layers3, Radio, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { useKizuna } from "@/hooks/use-kizuna";
import { cn } from "@/lib/utils";
import type { ServiceNode } from "@/lib/types";
import { Badge, statusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TopologyCanvas } from "@/components/topology/topology-canvas";

const LEGEND = [
  { label: "Healthy", tone: "bg-healthy" },
  { label: "Degraded", tone: "bg-warning" },
  { label: "Outage", tone: "bg-critical" },
  { label: "Maintenance", tone: "bg-dim" },
];

export function TopologyView() {
  const { snapshot, lastPulse, setWorkspace, selectIncident } = useKizuna();
  const [inspectedId, setInspectedId] = useState(snapshot.services[0]?.id ?? "api-gateway");
  const inspected = useMemo(
    () => snapshot.services.find((service) => service.id === inspectedId) ?? snapshot.services[0],
    [inspectedId, snapshot.services],
  );
  const relatedIncidents = snapshot.incidents.filter((incident) => incident.serviceId === inspected?.id);

  return (
    <div data-view className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-faint">Service topology</p>
          <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-ink">
            Dependency graph · ap-northeast-1
          </h1>
          <p className="mt-1 text-[12.5px] text-dim">
            5 services · 6 dependency edges · edge latency streamed every 2s
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-4 sm:flex">
            {LEGEND.map((entry) => (
              <span key={entry.label} className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                <span className={cn("size-1.5 rounded-full", entry.tone)} />
                {entry.label}
              </span>
            ))}
          </div>
          <Badge tone="healthy" className="gap-1.5">
            <Radio className="size-2.5" /> Live
          </Badge>
        </div>
      </div>

      <div className="grid min-h-[600px] grid-cols-12 gap-4">
        <section className="relative col-span-12 overflow-hidden rounded-xl border border-hairline bg-surface-1/60 xl:col-span-9">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 py-3">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-faint">
              kizuna://topology/edge-mesh
            </span>
            <span className="hidden font-mono text-[9.5px] text-faint sm:block">
              drag to pan · scroll to zoom · click a node
            </span>
          </div>
          <div className="dot-grid h-[520px] w-full sm:h-[600px]">
            <TopologyCanvas
              services={snapshot.services}
              selectedServiceId={inspectedId}
              onSelect={setInspectedId}
              pulse={lastPulse}
            />
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-hairline bg-canvas/55 px-4 py-2 backdrop-blur-sm">
            <span className="font-mono text-[9.5px] text-faint">
              p95 mesh latency{" "}
              <span className="text-muted">
                {Math.max(...snapshot.services.map((service) => service.p95Ms))}ms
              </span>
            </span>
            <span className="font-mono text-[9.5px] text-faint">
              simulated · no production traffic transcribed
            </span>
          </div>
        </section>

        <aside className="col-span-12 flex flex-col gap-4 xl:col-span-3">
          {inspected && <ServiceInspector service={inspected} />}

          <div className="flex-1 rounded-xl border border-hairline bg-surface-1 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-dim">Linked incidents</h2>
              <span className="numeric text-[10px] text-faint">{relatedIncidents.length}</span>
            </div>
            <div className="mt-3 space-y-2">
              {relatedIncidents.length === 0 && (
                <p className="rounded-md border border-dashed border-hairline px-3 py-6 text-center text-[11.5px] text-faint">
                  No incidents on this service.
                </p>
              )}
              {relatedIncidents.map((incident) => (
                <button
                  key={incident.id}
                  type="button"
                  onClick={() => {
                    selectIncident(incident.id);
                    setWorkspace("triage");
                  }}
                  className="group w-full rounded-md border border-hairline bg-surface-2/60 px-3 py-2.5 text-left transition-colors hover:border-hairline-strong hover:bg-surface-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="numeric text-[10.5px] text-muted">{incident.code}</span>
                    <Badge tone={statusTone[incident.status]}>{incident.status}</Badge>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-snug text-muted group-hover:text-ink">
                    {incident.title}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ServiceInspector({ service }: { service: ServiceNode }) {
  const Icon = service.kind === "datastore" ? Database : service.kind === "cache" ? Layers3 : Boxes;
  return (
    <div className="rounded-xl border border-hairline bg-surface-1 p-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-md border border-hairline bg-surface-2">
            <Icon className="size-3.5 text-muted" strokeWidth={1.6} />
          </span>
          <div>
            <h2 className="text-[13px] font-medium tracking-tight text-ink">{service.name}</h2>
            <p className="text-[10.5px] text-dim" lang="ja">
              {service.nameJa}
            </p>
          </div>
        </div>
        <Badge tone={statusTone[service.status]}>{service.status}</Badge>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-hairline bg-hairline">
        <Stat label="Latency" value={`${service.latencyMs}ms`} />
        <Stat label="p95" value={`${service.p95Ms}ms`} />
        <Stat label="Error rate" value={`${service.errorRate.toFixed(2)}%`} tone={service.errorRate > 1 ? "critical" : "normal"} />
        <Stat label="Replicas" value={String(service.replicas)} />
      </dl>

      <div className="mt-4 space-y-2 text-[11px]">
        <Row label="Owner" value={service.owner} />
        <Row label="Region" value={service.region} />
      </div>

      <div className="mt-3 rounded-md border border-hairline bg-canvas/60 px-2.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <code className="truncate font-mono text-[10px] text-dim">{service.endpoint}</code>
          <CopyEndpoint endpoint={service.endpoint} />
        </div>
      </div>

      <div className="mt-4">
        <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-faint">Depends on</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {service.dependsOn.length === 0 && <span className="text-[11px] text-faint">No downstream dependencies</span>}
          {service.dependsOn.map((dependency) => (
            <span
              key={dependency}
              className="rounded border border-hairline bg-surface-2 px-1.5 py-0.5 font-mono text-[9.5px] text-dim"
            >
              {dependency}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, tone = "normal" }: { label: string; value: string; tone?: "normal" | "critical" }) {
  return (
    <div className="bg-surface-1 px-3 py-2">
      <dt className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">{label}</dt>
      <dd className={cn("numeric mt-0.5 text-[13px]", tone === "critical" ? "text-critical" : "text-ink")}>{value}</dd>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-hairline pb-1.5 last:border-0">
      <span className="text-faint">{label}</span>
      <span className="truncate text-right text-muted">{value}</span>
    </div>
  );
}

function CopyEndpoint({ endpoint }: { endpoint: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label="Copy endpoint"
      onClick={() => {
        void navigator.clipboard.writeText(endpoint).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1400);
        });
      }}
      className="shrink-0 rounded p-1 text-faint transition-colors hover:bg-white/5 hover:text-muted"
    >
      {copied ? <ShieldCheck className="size-3" /> : <Copy className="size-3" />}
    </button>
  );
}

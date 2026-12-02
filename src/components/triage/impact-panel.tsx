"use client";

import { CheckCircle2, CircleAlert, Loader2, ShieldCheck, Siren } from "lucide-react";
import { useKizuna } from "@/hooks/use-kizuna";
import { useNow } from "@/hooks/use-sla-timer";
import { incidentLogLines } from "@/lib/incident-simulator";
import { computeSlaState, formatCountdown } from "@/lib/sla";
import { cn, formatDateLabel } from "@/lib/utils";
import { Badge, severityTone, statusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function ImpactPanel() {
  const { snapshot, selectedIncident, resolveIncident, setIncidentStatus, pendingIncidentId } = useKizuna();
  const now = useNow();

  if (!selectedIncident) {
    return <div className="rounded-xl border border-hairline bg-surface-1" />;
  }

  const service = snapshot.services.find((entry) => entry.id === selectedIncident.serviceId);
  const sla = computeSlaState(selectedIncident, now);
  const pending = pendingIncidentId === selectedIncident.id;
  const logs = incidentLogLines(selectedIncident);
  const resolved = selectedIncident.status === "resolved";

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto">
      <section className="rounded-xl border border-hairline bg-surface-1 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-dim">Service impact</h2>
          {service && <Badge tone={statusTone[service.status]}>{service.status}</Badge>}
        </div>

        <div className="mt-3 space-y-2 text-[11.5px]">
          <Field label="Service" value={selectedIncident.serviceName} />
          <Field label="Region" value={service?.region ?? "ap-northeast-1"} />
          <Field label="Severity" value={selectedIncident.severity} mono tone={selectedIncident.severity === "P1" ? "critical" : undefined} />
          <Field label="Assignee" value={selectedIncident.assignee} />
          <Field label="Reporter" value={selectedIncident.reporter} />
        </div>

        <div className="mt-4 rounded-lg border border-hairline bg-canvas/60 p-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">SLA window · {selectedIncident.slaTargetMinutes}m</span>
            {resolved ? (
              <span className={cn("font-mono text-[10px]", sla.urgency === "met" ? "text-healthy" : "text-critical")}>
                {sla.urgency === "met" ? "Met" : "Breached"}
              </span>
            ) : (
              <span className={cn("font-mono text-[10px]", sla.breached ? "text-critical" : "text-muted")}>
                {sla.breached ? "Breached" : "Remaining"}
              </span>
            )}
          </div>
          <p
            role="timer"
            className={cn(
              "numeric mt-2 text-[26px] leading-none tracking-tight",
              resolved
                ? sla.urgency === "met"
                  ? "text-healthy"
                  : "text-critical"
                : sla.urgency === "critical" || sla.urgency === "breached"
                  ? "text-critical"
                  : sla.urgency === "warning"
                    ? "text-warning"
                    : "text-ink",
            )}
          >
            {resolved ? formatCountdown(Math.abs(sla.remainingMs)) : sla.label}
          </p>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-500",
                sla.breached
                  ? "bg-critical"
                  : sla.urgency === "warning" || sla.urgency === "critical"
                    ? "bg-warning"
                    : "bg-healthy",
              )}
              style={{ width: `${Math.min(100, sla.elapsedRatio * 100)}%` }}
            />
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-hairline bg-surface-1">
        <div className="flex items-center justify-between border-b border-hairline px-4 py-2.5">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-dim">Endpoint log</h2>
          <span className="numeric truncate text-[9.5px] text-faint">{selectedIncident.endpoint}</span>
        </div>
        <div className="space-y-1.5 px-3 py-3">
          {logs.map((log, index) => (
            <div key={`${log.line}-${index}`} className="flex gap-2 font-mono text-[9.5px] leading-relaxed">
              <span
                className={cn(
                  "shrink-0",
                  log.level === "ERROR" ? "text-critical" : log.level === "WARN" ? "text-warning" : "text-dim",
                )}
              >
                {log.level}
              </span>
              <span className="break-all text-muted/80">{log.line}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-auto rounded-xl border border-hairline bg-surface-1 p-4">
        <h2 className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-dim">
          <Siren className="size-3 text-dim" /> Resolution controls
        </h2>

        <div className="mt-2 flex items-start gap-2 text-[10.5px] text-faint">
          <CircleAlert className="mt-px size-3 shrink-0" />
          State changes are appended to the immutable audit trail.
        </div>

        <div className="mt-3 space-y-2">
          {!resolved && selectedIncident.status === "open" && (
            <Button
              variant="secondary"
              className="w-full"
              disabled={pending}
              onClick={() => void setIncidentStatus(selectedIncident.id, "mitigating")}
            >
              {pending ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
              Acknowledge &amp; mitigate
            </Button>
          )}
          {!resolved && selectedIncident.status === "mitigating" && (
            <Button
              variant="outline"
              className="w-full"
              disabled={pending}
              onClick={() => void setIncidentStatus(selectedIncident.id, "monitoring")}
            >
              {pending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              Move to monitoring
            </Button>
          )}
          {resolved ? (
            <div className="rounded-md border border-healthy/25 bg-healthy/[0.06] px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[11.5px] text-healthy">
                <CheckCircle2 className="size-3.5" /> Resolved
              </p>
              <p className="mt-1 font-mono text-[10px] text-dim">
                {selectedIncident.resolvedAt ? formatDateLabel(selectedIncident.resolvedAt) : "just now"} · reconciled
              </p>
            </div>
          ) : (
            <Button
              variant="primary"
              className="w-full"
              disabled={pending}
              onClick={() => void resolveIncident(selectedIncident.id)}
            >
              {pending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              Resolve incident
            </Button>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-hairline pt-2.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">Impact score</span>
          <span className="numeric text-[12px] text-muted">
            {(selectedIncident.severity === "P1" ? 9.4 : selectedIncident.severity === "P2" ? 6.1 : 3.2).toFixed(1)}
            <span className="text-faint"> / 10</span>
          </span>
        </div>
      </section>
    </div>
  );
}

function Field({
  label,
  value,
  mono = false,
  tone,
}: {
  label: string;
  value: string;
  mono?: boolean;
  tone?: "critical";
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-hairline pb-1.5 last:border-0 last:pb-0">
      <span className="shrink-0 text-faint">{label}</span>
      <span className={cn("truncate text-right text-muted", mono && "numeric", tone === "critical" && "text-critical")}>
        {value}
      </span>
    </div>
  );
}

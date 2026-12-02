"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef, useState } from "react";
import { useKizuna } from "@/hooks/use-kizuna";
import { computeSlaState } from "@/lib/sla";
import { useNow } from "@/hooks/use-sla-timer";
import { cn } from "@/lib/utils";
import type { Severity } from "@/lib/types";
import { Badge, severityTone } from "@/components/ui/badge";

const SEVERITY_FILTERS: (Severity | "all")[] = ["all", "P1", "P2", "P3", "P4"];

export function TicketQueue() {
  const { snapshot, selectedIncidentId, selectIncident } = useKizuna();
  const now = useNow();
  const [severity, setSeverity] = useState<Severity | "all">("all");
  const [activeOnly, setActiveOnly] = useState(true);
  const scope = useRef<HTMLDivElement>(null);
  const previousCount = useRef(snapshot.incidents.length);

  const incidents = snapshot.incidents.filter((incident) => {
    if (severity !== "all" && incident.severity !== severity) return false;
    if (activeOnly && incident.status === "resolved") return false;
    return true;
  });

  useGSAP(
    () => {
      if (!scope.current) return;
      const rows = scope.current.querySelectorAll<HTMLElement>("[data-ticket-row]");
      if (snapshot.incidents.length > previousCount.current && rows[0]) {
        gsap.fromTo(
          rows[0],
          { y: -12, opacity: 0, borderColor: "rgba(239,68,68,0.6)" },
          { y: 0, opacity: 1, duration: 0.42, ease: "power3.out", clearProps: "transform,opacity" },
        );
      }
      previousCount.current = snapshot.incidents.length;
    },
    { scope, dependencies: [snapshot.incidents.length] },
  );

  return (
    <div ref={scope} className="flex h-full min-h-0 flex-col rounded-xl border border-hairline bg-surface-1">
      <div className="border-b border-hairline px-3.5 py-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-dim">Incident queue</h2>
          <span className="numeric text-[10px] text-faint">{incidents.length.toString().padStart(2, "0")}</span>
        </div>
        <div className="mt-2.5 flex items-center gap-1">
          {SEVERITY_FILTERS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setSeverity(value)}
              className={cn(
                "rounded border px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.06em] transition-colors",
                severity === value
                  ? "border-hairline-strong bg-white/[0.07] text-ink"
                  : "border-transparent text-faint hover:text-muted",
              )}
            >
              {value === "all" ? "All" : value}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setActiveOnly((value) => !value)}
            className={cn(
              "ml-auto rounded border px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.06em] transition-colors",
              activeOnly
                ? "border-healthy/30 bg-healthy/10 text-healthy"
                : "border-hairline text-dim hover:text-muted",
            )}
          >
            Active
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {incidents.length === 0 && (
          <p className="px-4 py-10 text-center text-[11.5px] text-faint">No incidents match this filter.</p>
        )}
        {incidents.map((incident) => {
          const sla = computeSlaState(incident, now);
          const selected = incident.id === selectedIncidentId;
          return (
            <button
              key={incident.id}
              type="button"
              data-ticket-row
              onClick={() => selectIncident(incident.id)}
              aria-pressed={selected}
              className={cn(
                "relative block w-full border-b border-hairline px-3.5 py-3 text-left transition-colors duration-150",
                selected ? "bg-white/[0.045]" : "hover:bg-white/[0.025]",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-y-0 left-0 w-[2px]",
                  incident.severity === "P1"
                    ? "bg-critical"
                    : incident.severity === "P2"
                      ? "bg-warning"
                      : incident.severity === "P3"
                        ? "bg-grounded"
                        : "bg-dim",
                  selected ? "opacity-100" : "opacity-35",
                )}
              />
              <div className="flex items-center justify-between gap-2">
                <span className="numeric text-[10.5px] text-muted">{incident.code}</span>
                <Badge tone={severityTone[incident.severity]}>{incident.severity}</Badge>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[11.5px] font-medium leading-snug text-ink/90">
                {incident.title}
              </p>
              <p className="mt-1 line-clamp-1 text-[10.5px] text-dim" lang="ja">
                {incident.titleJa}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[10px] text-faint">
                  <span className="size-3.5 rounded-full border border-hairline bg-surface-3 text-center text-[7px] leading-[13px] text-muted">
                    {incident.assignee.slice(0, 1)}
                  </span>
                  {incident.assignee}
                </span>
                <span
                  role="timer"
                  aria-live="off"
                  className={cn(
                    "numeric text-[10.5px]",
                    sla.urgency === "breached"
                      ? "text-critical"
                      : sla.urgency === "critical"
                        ? "text-critical/90"
                        : sla.urgency === "warning"
                          ? "text-warning"
                          : sla.urgency === "met"
                            ? "text-healthy"
                            : "text-dim",
                  )}
                >
                  {sla.urgency === "met" ? "SLA met" : sla.label}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

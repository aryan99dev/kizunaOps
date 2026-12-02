"use client";

import { Gauge, GitBranch, Languages, Loader2, Radio, Zap } from "lucide-react";
import { useKizuna } from "@/hooks/use-kizuna";
import { useNow } from "@/hooks/use-sla-timer";
import { cn, formatClock } from "@/lib/utils";
import type { WorkspaceId } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const WORKSPACES: { id: WorkspaceId; label: string; icon: typeof Gauge }[] = [
  { id: "overview", label: "Overview", icon: Gauge },
  { id: "topology", label: "Topology", icon: GitBranch },
  { id: "triage", label: "Triage", icon: Languages },
  { id: "telemetry", label: "Telemetry", icon: Radio },
];

export function CommandBar() {
  const { snapshot, workspace, setWorkspace, simulate, simulating } = useKizuna();
  const now = useNow();

  const { p1Open, activeIncidents } = snapshot.metrics;
  const health = p1Open > 0 ? "critical" : activeIncidents > 0 ? "warning" : "healthy";
  const healthLabel =
    p1Open > 0
      ? `${activeIncidents} active · ${p1Open} P1`
      : activeIncidents > 0
        ? `${activeIncidents} active · SLA held`
        : "All systems nominal";

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/85 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center gap-5 px-5">
        <div className="flex shrink-0 items-center gap-2.5">
          <KizunaMark health={health} />
          <div className="flex flex-col leading-none">
            <span className="text-[13px] font-semibold tracking-[0.16em] text-ink">KIZUNA</span>
            <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.42em] text-dim">Ops</span>
          </div>
        </div>

        <div className="hidden h-6 w-px bg-hairline lg:block" />

        <div className="hidden items-center gap-2 lg:flex">
          <span
            className={cn(
              "health-pulse size-1.5 rounded-full",
              health === "critical" ? "bg-critical" : health === "warning" ? "bg-warning" : "bg-healthy",
            )}
          />
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">{healthLabel}</span>
        </div>

        <nav aria-label="Workspace" className="ml-auto min-w-0">
          <div className="flex items-center gap-0.5 rounded-md border border-hairline bg-surface-1/70 p-0.5">
            {WORKSPACES.map((entry) => {
              const Icon = entry.icon;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setWorkspace(entry.id)}
                  aria-current={workspace === entry.id ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-1.5 rounded-[5px] px-2.5 py-1.5 text-[11.5px] font-medium transition-colors duration-150",
                    workspace === entry.id
                      ? "bg-white/[0.07] text-ink"
                      : "text-dim hover:bg-white/[0.03] hover:text-muted",
                  )}
                >
                  <Icon className="size-3.5" strokeWidth={1.7} />
                  <span className="hidden sm:inline">{entry.label}</span>
                  {workspace === entry.id && (
                    <span className="absolute -bottom-[7px] left-1/2 h-px w-5 -translate-x-1/2 bg-grounded" />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="hidden shrink-0 items-center gap-4 font-mono text-[10.5px] tabular-nums text-dim xl:flex">
          <div className="flex flex-col items-end leading-tight">
            <span className="text-[9px] uppercase tracking-[0.14em] text-faint">JST</span>
            <span className="text-muted">{formatClock(new Date(now), "Asia/Tokyo")}</span>
          </div>
          <div className="flex flex-col items-end leading-tight">
            <span className="text-[9px] uppercase tracking-[0.14em] text-faint">UTC</span>
            <span>{formatClock(new Date(now), "UTC")}</span>
          </div>
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-surface-1 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-dim md:inline-flex">
              <span
                className={cn(
                  "size-1 rounded-full",
                  snapshot.persistence === "postgres" ? "bg-grounded" : "bg-healthy",
                )}
              />
              {snapshot.persistence === "postgres" ? "pg audit" : "in-memory"}
            </span>
          </TooltipTrigger>
          <TooltipContent>
            {snapshot.persistence === "postgres"
              ? "Audit trail mirrored to PostgreSQL. Snapshot state is canonical in memory."
              : "Zero-infrastructure mode. All state is held in the process; the demo runs on npm run dev without Docker."}
          </TooltipContent>
        </Tooltip>

        <Button
          variant="danger"
          size="md"
          onClick={() => void simulate()}
          disabled={simulating}
          className="group shrink-0"
          aria-label="Simulate incident"
        >
          {simulating ? (
            <Loader2 className="animate-spin" />
          ) : (
            <Zap className="transition-transform duration-150 group-hover:scale-110" />
          )}
          <span className="hidden sm:inline">{simulating ? "Degrading…" : "Simulate incident"}</span>
          <kbd className="ml-1 hidden rounded border border-critical/30 px-1 font-mono text-[9px] text-critical/70 lg:inline">
            S
          </kbd>
        </Button>
      </div>
    </header>
  );
}

function KizunaMark({ health }: { health: "healthy" | "warning" | "critical" }) {
  const stroke = health === "critical" ? "#ef4444" : health === "warning" ? "#f59e0b" : "#10b981";
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="24" height="24" rx="7" stroke="rgba(255,255,255,0.16)" />
      <path d="M8 7.5v11" stroke="#f4f4f5" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8 13.2 16 7.5" stroke="rgba(244,244,245,0.55)" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M8 13.2 16 18.5" stroke="rgba(244,244,245,0.55)" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="18" cy="13" r="3.2" stroke={stroke} strokeWidth="1.5" />
      <circle cx="18" cy="13" r="1" fill={stroke} />
    </svg>
  );
}

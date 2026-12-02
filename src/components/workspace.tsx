"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { AlertTriangle, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useKizuna } from "@/hooks/use-kizuna";
import { EASE, entranceTimeline, reduceMotion } from "@/lib/animations";
import type { KizunaSnapshot } from "@/lib/types";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CommandBar } from "@/components/command-bar";
import { CopilotDrawer } from "@/components/copilot-drawer";
import { KizunaProvider } from "@/components/providers/kizuna-provider";
import { OverviewView } from "@/components/overview-view";
import { TelemetryView } from "@/components/telemetry-view";
import { TopologyView } from "@/components/topology-view";
import { TriageView } from "@/components/triage-view";

export function Workspace({ initialSnapshot }: { initialSnapshot: KizunaSnapshot }) {
  return (
    <TooltipProvider delayDuration={140} skipDelayDuration={280}>
      <KizunaProvider initialState={initialSnapshot}>
        <WorkspaceShell />
      </KizunaProvider>
    </TooltipProvider>
  );
}

function WorkspaceShell() {
  const { workspace, simulate, error, dismissError } = useKizuna();
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      entranceTimeline(scope.current);
    },
    { scope },
  );

  useGSAP(
    () => {
      if (!scope.current) return;
      const view = scope.current.querySelector<HTMLElement>("[data-view]");
      if (!view || reduceMotion()) return;
      gsap.fromTo(
        view,
        { y: 8, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.32, ease: EASE.out, clearProps: "transform,opacity" },
      );
    },
    { scope, dependencies: [workspace] },
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        void simulate();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [simulate]);

  return (
    <div ref={scope} className="min-h-dvh bg-canvas">
      <CommandBar />
      <main className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-5">
        {workspace === "overview" && <OverviewView />}
        {workspace === "topology" && <TopologyView />}
        {workspace === "triage" && <TriageView />}
        {workspace === "telemetry" && <TelemetryView />}
      </main>

      <footer className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-2 px-5 pb-6 pt-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
        <span>KizunaOps · bilingual IT operations · simulated enterprise data</span>
        <span>jst +09:00 · en ↔ ja · runbook corpus 2026.11</span>
      </footer>

      <CopilotDrawer />

      {error && (
        <div
          role="alert"
          className="fixed bottom-5 right-5 z-[60] flex max-w-sm items-start gap-2.5 rounded-lg border border-critical/35 bg-surface-2 px-3.5 py-3 shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-critical" />
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium text-ink">Action failed</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-dim">{error}</p>
          </div>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={dismissError}
            className="shrink-0 rounded p-0.5 text-faint transition-colors hover:text-ink"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

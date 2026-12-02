"use client";

import { useKizuna } from "@/hooks/use-kizuna";
import { ConversationThread } from "@/components/triage/conversation-thread";
import { ImpactPanel } from "@/components/triage/impact-panel";
import { TicketQueue } from "@/components/triage/ticket-queue";

export function TriageView() {
  const { snapshot, selectedIncident } = useKizuna();
  const open = snapshot.incidents.filter((incident) => incident.status !== "resolved").length;

  return (
    <div data-view className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-faint">Triage desk</p>
          <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-ink">
            Bilingual incident workspace
          </h1>
          <p className="mt-1 text-[12.5px] text-dim">
            {open} open · glossary-locked English ↔ Japanese · {selectedIncident?.code ?? "no selection"}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-hairline bg-surface-1 px-2.5 py-1.5">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-grounded/60" />
            <span className="relative inline-flex size-1.5 rounded-full bg-grounded" />
          </span>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">Translation guard active</span>
        </div>
      </div>

      <div className="grid min-h-[660px] grid-cols-12 gap-3 xl:h-[calc(100dvh-186px)]">
        <div className="col-span-12 min-h-[320px] lg:col-span-4 xl:col-span-3 xl:min-h-0">
          <TicketQueue />
        </div>
        <div className="col-span-12 min-h-[520px] lg:col-span-8 xl:col-span-6 xl:min-h-0">
          <ConversationThread />
        </div>
        <div className="col-span-12 min-h-[420px] lg:col-span-12 xl:col-span-3 xl:min-h-0">
          <ImpactPanel />
        </div>
      </div>
    </div>
  );
}

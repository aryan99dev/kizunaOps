"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Languages, Lock, Sparkles } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useKizuna } from "@/hooks/use-kizuna";
import {
  alignBilingual,
  glossaryTermsIn,
  segmentGlossary,
} from "@/lib/glossary-engine";
import { EASE, reduceMotion } from "@/lib/animations";
import { cn, formatDateLabel, relativeTime } from "@/lib/utils";
import type { GlossaryTerm, Message } from "@/lib/types";
import { Badge, severityTone, statusTone } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type ViewMode = "en" | "ja" | "split";

const ROLE_LABEL: Record<Message["role"], string> = {
  customer: "Customer",
  engineer: "Kizuna support",
  system: "System",
  copilot: "Copilot",
};

export function ConversationThread() {
  const { snapshot, selectedIncident, openCopilot } = useKizuna();
  const [mode, setMode] = useState<ViewMode>("split");
  const scope = useRef<HTMLDivElement>(null);
  const now = Date.now();

  const messages = useMemo(
    () => snapshot.messages.filter((message) => message.incidentId === selectedIncident?.id),
    [snapshot.messages, selectedIncident?.id],
  );

  const ticketTerms = useMemo(() => {
    const corpus = [selectedIncident?.title ?? "", selectedIncident?.summary ?? "", ...messages.map((message) => message.bodyEn)];
    const found = corpus.flatMap((text) => glossaryTermsIn(text));
    return found.filter(
      (term, index, all) => all.findIndex((entry) => entry.canonical === term.canonical) === index,
    );
  }, [messages, selectedIncident]);

  useGSAP(
    () => {
      if (!scope.current || reduceMotion()) return;
      const blocks = scope.current.querySelectorAll<HTMLElement>("[data-message]");
      gsap.fromTo(
        blocks,
        { y: 10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.34, ease: EASE.expo, stagger: 0.035, clearProps: "transform,opacity" },
      );
    },
    { scope, dependencies: [selectedIncident?.id, mode], revertOnUpdate: true },
  );

  if (!selectedIncident) {
    return (
      <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-hairline bg-surface-1 text-[12px] text-faint">
        Select an incident from the queue.
      </div>
    );
  }

  return (
    <div ref={scope} className="flex h-full min-h-0 flex-col rounded-xl border border-hairline bg-surface-1">
      <div className="border-b border-hairline px-4 py-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="numeric text-[10.5px] text-muted">{selectedIncident.code}</span>
              <Badge tone={severityTone[selectedIncident.severity]}>{selectedIncident.severity}</Badge>
              <Badge tone={statusTone[selectedIncident.status]}>{selectedIncident.status}</Badge>
              <span className="font-mono text-[9.5px] text-faint">
                opened {relativeTime(selectedIncident.createdAt, now)}
              </span>
            </div>
            <h2 className="mt-2 text-[15px] font-semibold tracking-[-0.015em] text-ink">{selectedIncident.title}</h2>
            <p className="mt-1 text-[12px] text-muted" lang="ja">
              {selectedIncident.titleJa}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCopilot(selectedIncident.id)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-grounded/35 bg-grounded/10 px-2.5 py-1.5 text-[11px] font-medium text-[#b3b4ff] transition-colors hover:border-grounded/60 hover:bg-grounded/15"
          >
            <Sparkles className="size-3" />
            Runbook copilot
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Tabs value={mode} onValueChange={(value) => setMode(value as ViewMode)}>
            <TabsList>
              <TabsTrigger value="en">English</TabsTrigger>
              <TabsTrigger value="ja">日本語</TabsTrigger>
              <TabsTrigger value="split">Split diff</TabsTrigger>
            </TabsList>
          </Tabs>
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-faint">
            <Lock className="size-2.5" />
            {ticketTerms.filter((term) => term.locked).length} protected terms
          </span>
          <span className="hidden items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-faint sm:inline-flex">
            <Languages className="size-2.5" />
            {messages.length} messages
          </span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {mode === "split" ? (
          <SplitThread messages={messages} />
        ) : (
          <div className="space-y-4">
            {messages.map((message) => (
              <MessageCard key={message.id} message={message} mode={mode} />
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-hairline px-4 py-3">
        <div className="flex flex-wrap gap-1.5">
          {ticketTerms.slice(0, 7).map((term) => (
            <Tooltip key={term.canonical}>
              <TooltipTrigger asChild>
                <span
                  className={cn(
                    "inline-flex cursor-help items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9.5px]",
                    term.locked
                      ? "border-grounded/30 bg-grounded/10 text-[#a5a6ff]"
                      : "border-hairline bg-surface-2 text-dim",
                  )}
                >
                  {term.locked && <Lock className="size-2" />}
                  {term.canonical}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#a5a6ff]">
                  {term.category} · JA {term.ja}
                </span>
                <p className="mt-1.5 leading-relaxed">{term.definition}</p>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </div>
    </div>
  );
}

function SplitThread({ messages }: { messages: Message[] }) {
  return (
    <div className="space-y-4">
      {messages.map((message) => {
        const rows = alignBilingual(message.bodyEn, message.bodyJa);
        return (
          <article key={message.id} data-message className="overflow-hidden rounded-lg border border-hairline bg-surface-2/50">
            <div className="flex items-center justify-between gap-3 border-b border-hairline px-3 py-2">
              <AuthorHeader message={message} />
              <span className="font-mono text-[9.5px] text-faint">{formatDateLabel(message.at)}</span>
            </div>
            <div className="grid grid-cols-1 divide-y divide-hairline md:grid-cols-2 md:divide-x md:divide-y-0">
              <div className="space-y-2 px-3 py-2.5">
                <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-faint">EN · source</span>
                {rows.map((row) => (
                  <p key={`en-${row.index}`} className="text-[11.5px] leading-relaxed text-ink/85">
                    <HighlightedText text={row.en} />
                  </p>
                ))}
              </div>
              <div className="space-y-2 bg-canvas/25 px-3 py-2.5">
                <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-faint">JA · 翻訳</span>
                {rows.map((row) => (
                  <p key={`ja-${row.index}`} lang="ja" className="text-[11.5px] leading-relaxed text-muted">
                    <HighlightedText text={row.ja} />
                  </p>
                ))}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function MessageCard({ message, mode }: { message: Message; mode: Exclude<ViewMode, "split"> }) {
  return (
    <article data-message className="rounded-lg border border-hairline bg-surface-2/50 px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <AuthorHeader message={message} />
        <span className="font-mono text-[9.5px] text-faint">{formatDateLabel(message.at)}</span>
      </div>
      <p
        className="mt-2.5 text-[12px] leading-relaxed text-ink/85"
        lang={mode === "ja" ? "ja" : "en"}
      >
        <HighlightedText text={mode === "ja" ? message.bodyJa : message.bodyEn} />
      </p>
    </article>
  );
}

function AuthorHeader({ message }: { message: Message }) {
  const initials = message.author
    .split(" ")
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2);
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[9px]",
          message.role === "engineer"
            ? "border-healthy/30 bg-healthy/10 text-healthy"
            : message.role === "copilot"
              ? "border-grounded/35 bg-grounded/15 text-[#b3b4ff]"
              : "border-hairline bg-surface-3 text-muted",
        )}
      >
        {initials}
      </span>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-[11.5px] text-ink">
          {message.author}
          {message.authorJa !== message.author && (
            <span className="ml-1.5 text-[10px] text-dim" lang="ja">
              {message.authorJa}
            </span>
          )}
        </p>
        <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">{ROLE_LABEL[message.role]}</p>
      </div>
      {message.role === "copilot" && <Sparkles className="size-3 shrink-0 text-grounded" />}
    </div>
  );
}

function HighlightedText({ text }: { text: string }) {
  const segments = segmentGlossary(text);
  return (
    <>
      {segments.map((segment, index) =>
        segment.type === "term" && segment.term ? (
          <TermMark key={`${segment.value}-${index}`} term={segment.term} surface={segment.value} />
        ) : (
          <span key={`text-${index}`}>{segment.value}</span>
        ),
      )}
    </>
  );
}

function TermMark({ term, surface }: { term: GlossaryTerm; surface: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <mark
          className={cn(
            "cursor-help rounded-[3px] px-0.5 py-px",
            term.locked
              ? "bg-grounded/15 text-[#c0c1ff] shadow-[inset_0_-1px_0_rgba(99,102,241,0.55)]"
              : "bg-white/[0.06] text-ink/90",
          )}
        >
          {surface}
        </mark>
      </TooltipTrigger>
      <TooltipContent>
        <div className="flex items-center gap-1.5">
          <Lock className="size-2.5 text-[#a5a6ff]" />
          <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
            {term.locked ? "locked" : "tracked"} · {term.category}
          </span>
        </div>
        <p className="mt-1 font-medium text-ink">{term.canonical}</p>
        <p className="text-[11px] text-muted" lang="ja">
          {term.ja}
        </p>
        <p className="mt-1.5 text-[11px] leading-relaxed text-dim">{term.definition}</p>
      </TooltipContent>
    </Tooltip>
  );
}

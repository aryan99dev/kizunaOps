"use client";

import { useGSAP } from "@gsap/react";
import * as Dialog from "@radix-ui/react-dialog";
import gsap from "gsap";
import {
  BookOpen,
  Check,
  ChevronRight,
  ClipboardCopy,
  FileText,
  Loader2,
  Lock,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useKizuna } from "@/hooks/use-kizuna";
import { EASE, reduceMotion } from "@/lib/animations";
import { segmentGlossary } from "@/lib/glossary-engine";
import { cn } from "@/lib/utils";
import type { BilingualDraft, Citation, CopilotAnalysis } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function CopilotDrawer() {
  const { copilotOpen, closeCopilot, selectedIncident } = useKizuna();
  const [analysis, setAnalysis] = useState<CopilotAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCitation, setActiveCitation] = useState<string | null>(null);
  const [draft, setDraft] = useState<BilingualDraft | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!contentRef.current || reduceMotion() || !copilotOpen) return;
      const timeline = gsap.timeline({ defaults: { ease: EASE.expo } });
      timeline
        .fromTo("[data-copilot-overlay]", { opacity: 0 }, { opacity: 1, duration: 0.24 })
        .fromTo(
          contentRef.current,
          { x: 32, opacity: 0, filter: "blur(6px)" },
          { x: 0, opacity: 1, filter: "blur(0px)", duration: 0.42, clearProps: "filter,transform,opacity" },
          0.02,
        );
    },
    { dependencies: [copilotOpen] },
  );

  useEffect(() => {
    if (!copilotOpen || !selectedIncident) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setDraft(null);
    setAnalysis(null);
    setActiveCitation(null);
    fetch(`/api/copilot?incidentId=${encodeURIComponent(selectedIncident.id)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Copilot analysis unavailable");
        return (await response.json()) as CopilotAnalysis;
      })
      .then((payload) => {
        if (cancelled) return;
        setAnalysis(payload);
        setActiveCitation(payload.citations[0]?.sectionId ?? null);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Copilot analysis failed");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [copilotOpen, selectedIncident]);

  const copy = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopied(key);
    window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1600);
  };

  const generateDraft = async () => {
    if (!selectedIncident) return;
    setDrafting(true);
    setError(null);
    try {
      const response = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ incidentId: selectedIncident.id }),
      });
      if (!response.ok) throw new Error("Bilingual draft could not be generated");
      setDraft((await response.json()) as BilingualDraft);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Draft failed");
    } finally {
      setDrafting(false);
    }
  };

  const citation = analysis?.citations.find((entry) => entry.sectionId === activeCitation) ?? analysis?.citations[0];

  return (
    <Dialog.Root open={copilotOpen} onOpenChange={(open) => !open && closeCopilot()}>
      <Dialog.Portal>
        <Dialog.Overlay
          data-copilot-overlay
          className="fixed inset-0 z-50 bg-canvas/55 backdrop-blur-[3px]"
        />
        <Dialog.Content
          ref={contentRef}
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[560px] flex-col border-l border-hairline-strong bg-surface-1 shadow-[-24px_0_60px_rgba(0,0,0,0.5)] focus:outline-none"
        >
          <div className="flex items-start justify-between gap-3 border-b border-hairline px-5 py-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-md border border-grounded/40 bg-grounded/12">
                  <Sparkles className="size-3.5 text-[#a5a6ff]" />
                </span>
                <Dialog.Title className="text-[13.5px] font-semibold tracking-tight text-ink">
                  Runbook Copilot
                </Dialog.Title>
                <Badge tone="grounded">grounded</Badge>
              </div>
              <p className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-faint">
                {selectedIncident ? `${selectedIncident.code} · ${selectedIncident.serviceName}` : "No incident selected"}
              </p>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close copilot">
                <X />
              </Button>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {loading && <CopilotSkeleton />}

            {error && !loading && (
              <p className="rounded-md border border-critical/30 bg-critical/[0.07] px-3 py-2.5 text-[11.5px] text-critical">
                {error}
              </p>
            )}

            {!loading && analysis && (
              <div className="space-y-5">
                <section>
                  <div className="flex items-center justify-between">
                    <h3 className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">Probable root cause</h3>
                    <span className="flex items-center gap-1 font-mono text-[9.5px] text-dim">
                      confidence <span className="text-healthy">{Math.round(analysis.confidence * 100)}%</span>
                    </span>
                  </div>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-ink/90">{analysis.rootCause}</p>
                  <p className="mt-2 border-l border-grounded/40 pl-2.5 text-[11.5px] leading-relaxed text-muted" lang="ja">
                    {analysis.rootCauseJa}
                  </p>
                  <div className="mt-3 flex items-center gap-3 font-mono text-[9.5px] text-faint">
                    <span>retrieval {analysis.retrievalMs}ms</span>
                    <span className="h-2.5 w-px bg-hairline-strong" />
                    <span>{analysis.citations.length} passages</span>
                    <span className="h-2.5 w-px bg-hairline-strong" />
                    <span>{analysis.steps.length} remediation steps</span>
                  </div>
                </section>

                <section>
                  <h3 className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">Citations</h3>
                  <div className="mt-2 space-y-1.5">
                    {analysis.citations.map((entry) => (
                      <CitationRow
                        key={entry.sectionId}
                        citation={entry}
                        active={entry.sectionId === citation?.sectionId}
                        onSelect={() => setActiveCitation(entry.sectionId)}
                      />
                    ))}
                  </div>

                  {citation && (
                    <div className="mt-2.5 rounded-lg border border-grounded/25 bg-grounded/[0.05] p-3">
                      <div className="flex items-center gap-1.5">
                        <FileText className="size-3 text-[#a5a6ff]" />
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#a5a6ff]">
                          {citation.runbookId} · {citation.sectionId}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11.5px] font-medium text-ink">{citation.heading}</p>
                      <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                        <Excerpt text={citation.excerpt} />
                      </p>
                      <p className="mt-2 border-t border-grounded/15 pt-2 text-[11px] leading-relaxed text-dim" lang="ja">
                        {citation.excerptJa}
                      </p>
                    </div>
                  )}
                </section>

                <section>
                  <div className="flex items-center justify-between">
                    <h3 className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">Remediation</h3>
                    <span className="font-mono text-[9px] text-faint">run in order</span>
                  </div>
                  <ol className="mt-2 space-y-2">
                    {analysis.steps.map((step) => (
                      <li key={step.id} className="rounded-lg border border-hairline bg-surface-2/50 p-3">
                        <div className="flex items-start gap-2.5">
                          <span className="numeric flex size-5 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface-3 text-[9.5px] text-muted">
                            {step.order}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11.5px] font-medium text-ink">{step.title}</p>
                            <p className="text-[10.5px] text-dim" lang="ja">
                              {step.titleJa}
                            </p>
                            {step.command && (
                              <div className="mt-2 flex items-start gap-1.5 rounded border border-hairline bg-canvas/80 px-2 py-1.5">
                                <code className="min-w-0 flex-1 break-all font-mono text-[10px] leading-relaxed text-healthy/90">
                                  {step.command}
                                </code>
                                <button
                                  type="button"
                                  aria-label={`Copy command for ${step.title}`}
                                  onClick={() => void copy(step.id, step.command ?? "")}
                                  className="shrink-0 rounded p-0.5 text-faint transition-colors hover:text-muted"
                                >
                                  {copied === step.id ? <Check className="size-3 text-healthy" /> : <ClipboardCopy className="size-3" />}
                                </button>
                              </div>
                            )}
                            <p className="mt-1.5 text-[10.5px] leading-relaxed text-faint">{step.note}</p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>

                <section className="rounded-lg border border-hairline bg-surface-2/40 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-[11.5px] font-medium text-ink">Bilingual resolution reply</h3>
                      <p className="text-[10.5px] text-dim">Glossary-locked EN + JA, ready to send.</p>
                    </div>
                    <Button variant="grounded" size="sm" onClick={() => void generateDraft()} disabled={drafting}>
                      {drafting ? <Loader2 className="animate-spin" /> : <Sparkles />}
                      {drafting ? "Drafting…" : draft ? "Regenerate" : "Generate reply"}
                    </Button>
                  </div>

                  {draft && (
                    <div className="mt-3">
                      <Tabs defaultValue="en">
                        <div className="flex items-center justify-between gap-2">
                          <TabsList>
                            <TabsTrigger value="en">English</TabsTrigger>
                            <TabsTrigger value="ja">日本語</TabsTrigger>
                          </TabsList>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void copy("draft", `${draft.subject}\n\n${draft.bodyEn}`)}
                            >
                              {copied === "draft" ? <Check className="size-3 text-healthy" /> : <ClipboardCopy />}
                              Copy EN
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void copy("draft-ja", `${draft.subjectJa}\n\n${draft.bodyJa}`)}
                            >
                              {copied === "draft-ja" ? <Check className="size-3 text-healthy" /> : <ClipboardCopy />}
                              Copy JA
                            </Button>
                          </div>
                        </div>
                        <TabsContent value="en" className="mt-2">
                          <p className="font-mono text-[10px] text-muted">{draft.subject}</p>
                          <pre className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-md border border-hairline bg-canvas/70 p-3 font-sans text-[11.5px] leading-relaxed text-muted">
                            {draft.bodyEn}
                          </pre>
                        </TabsContent>
                        <TabsContent value="ja" className="mt-2">
                          <p className="font-mono text-[10px] text-muted" lang="ja">
                            {draft.subjectJa}
                          </p>
                          <pre
                            lang="ja"
                            className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-md border border-hairline bg-canvas/70 p-3 font-sans text-[11.5px] leading-relaxed text-muted"
                          >
                            {draft.bodyJa}
                          </pre>
                        </TabsContent>
                      </Tabs>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                          <Lock className="size-2.5" /> verified
                        </span>
                        {draft.protectedTerms.map((term) => (
                          <span
                            key={term}
                            className="rounded border border-grounded/25 bg-grounded/10 px-1.5 py-0.5 font-mono text-[9px] text-[#a5a6ff]"
                          >
                            {term}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-hairline px-5 py-3">
            <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
              <BookOpen className="size-3" /> runbook corpus v2026.11
            </span>
            <Button variant="ghost" size="sm" onClick={closeCopilot}>
              Close
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CitationRow({
  citation,
  active,
  onSelect,
}: {
  citation: Citation;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-md border px-2.5 py-2 text-left transition-colors",
        active
          ? "border-grounded/40 bg-grounded/[0.08]"
          : "border-hairline bg-surface-2/40 hover:border-hairline-strong hover:bg-surface-2",
      )}
    >
      <span className="numeric shrink-0 rounded border border-hairline bg-canvas/60 px-1 py-0.5 text-[9px] text-muted">
        {citation.relevance.toFixed(2)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[11.5px] text-ink/90">{citation.heading}</span>
        <span className="block truncate font-mono text-[9px] text-faint">
          {citation.runbookId} · {citation.runbookTitle}
        </span>
      </span>
      <ChevronRight className={cn("size-3 shrink-0", active ? "text-grounded" : "text-faint")} />
    </button>
  );
}

function Excerpt({ text }: { text: string }) {
  const segments = segmentGlossary(text);
  return (
    <>
      {segments.map((segment, index) =>
        segment.type === "term" ? (
          <mark key={`${segment.value}-${index}`} className="rounded-[2px] bg-grounded/15 px-0.5 text-[#c0c1ff]">
            {segment.value}
          </mark>
        ) : (
          <span key={`excerpt-${index}`}>{segment.value}</span>
        ),
      )}
    </>
  );
}

function CopilotSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Analyzing runbooks">
      {[88, 64, 96, 72, 40].map((width, index) => (
        <div
          key={index}
          className="h-3 animate-pulse rounded bg-white/[0.05]"
          style={{ width: `${width}%`, animationDelay: `${index * 80}ms` }}
        />
      ))}
      <div className="h-20 animate-pulse rounded-lg border border-hairline bg-surface-2/50" />
      <div className="space-y-2">
        {[0, 1, 2].map((index) => (
          <div key={index} className="h-16 animate-pulse rounded-lg border border-hairline bg-surface-2/30" />
        ))}
      </div>
    </div>
  );
}

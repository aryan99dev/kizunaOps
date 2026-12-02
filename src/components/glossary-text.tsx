"use client";

import type { ReactNode } from "react";
import { segmentGlossary } from "@/lib/glossary-engine";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function GlossaryText({ text, lang = "en" }: { text: string; lang?: "en" | "ja" }): ReactNode {
  const segments = segmentGlossary(text);
  return (
    <>
      {segments.map((segment, index) =>
        segment.type === "term" && segment.term ? (
          <Tooltip key={`${segment.value}-${index}`}>
            <TooltipTrigger asChild>
              <mark
                className="cursor-help rounded-[2px] bg-grounded/[0.14] px-0.5 text-[#c0c1ff]"
                lang={lang}
              >
                {segment.value}
              </mark>
            </TooltipTrigger>
            <TooltipContent>
              <p className="font-medium text-ink">{segment.term.canonical}</p>
              <p className="text-[11px] text-muted" lang="ja">
                {segment.term.ja}
              </p>
              <p className="mt-1.5 leading-relaxed text-dim">{segment.term.definition}</p>
            </TooltipContent>
          </Tooltip>
        ) : (
          <span key={`text-${index}`}>{segment.value}</span>
        ),
      )}
    </>
  );
}

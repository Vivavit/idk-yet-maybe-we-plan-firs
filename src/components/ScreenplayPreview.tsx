"use client";

import React, { useMemo } from "react";
import { Camera, Volume2, MessageSquareQuote, Clapperboard } from "lucide-react";
import { parseScreenplayBlocks } from "@/lib/scriptFormat";

interface Props {
  text: string;
  isStreaming?: boolean;
  emptyMessage?: string;
}

/**
 * Clean, editorial screenplay reader that turns raw script text into
 * scannable Scene cards, Visual/Camera beats, Sound notes, and Spoken VO/Dialogue blocks.
 */
export function ScreenplayPreview({
  text,
  isStreaming = false,
  emptyMessage = "Your formatted script will appear here...",
}: Props) {
  const blocks = useMemo(() => parseScreenplayBlocks(text), [text]);

  if (blocks.length === 0) {
    return (
      <div className="flex min-h-[220px] items-center justify-center rounded-[20px] bg-[var(--bg-subtle)] p-6 text-center text-[13.5px] text-[var(--text-secondary)]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-[20px] bg-[var(--bg-subtle)] p-4 sm:p-6">
      {blocks.map((block, idx) => {
        if (block.kind === "scene") {
          return (
            <div
              key={idx}
              className={`flex flex-wrap items-center gap-2.5 border-b hairline-divider pb-2 ${
                idx > 0 ? "pt-4" : "pt-0.5"
              }`}
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
                <Clapperboard className="h-3 w-3" />
                {block.sceneNumber ? `Scene ${block.sceneNumber}` : "Scene"}
              </span>
              <span className="font-mono text-[12.5px] font-semibold uppercase tracking-[0.05em] text-[var(--text-primary)]">
                {block.heading}
              </span>
            </div>
          );
        }

        if (block.kind === "visual") {
          return (
            <div
              key={idx}
              className="flex items-start gap-2.5 rounded-[14px] bg-[var(--bg-surface)] px-3.5 py-2.5 text-[13.5px] leading-[1.65]"
            >
              <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md bg-blue-500/12 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.08em] text-[var(--accent)]">
                <Camera className="h-3 w-3" />
                {block.label}
              </span>
              <p className="text-[var(--text-primary)]">{block.text}</p>
            </div>
          );
        }

        if (block.kind === "sound") {
          return (
            <div
              key={idx}
              className="flex items-start gap-2.5 rounded-[14px] bg-[var(--bg-surface)]/70 px-3.5 py-2 text-[13px] leading-[1.6]"
            >
              <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.08em] text-amber-600 dark:text-amber-300">
                <Volume2 className="h-3 w-3" />
                {block.label}
              </span>
              <p className="italic text-[var(--text-secondary)]">{block.text}</p>
            </div>
          );
        }

        if (block.kind === "dialogue") {
          return (
            <div
              key={idx}
              className="ml-2 border-l-2 border-[var(--accent)] pl-4 py-1 sm:ml-5"
            >
              <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--accent)]">
                <MessageSquareQuote className="h-3 w-3" />
                {block.speaker}
              </p>
              <p className="mt-1 text-[14.5px] font-medium leading-[1.65] text-[var(--text-primary)]">
                {block.text}
              </p>
            </div>
          );
        }

        return (
          <p
            key={idx}
            className="px-1 text-[13.5px] leading-[1.7] text-[var(--text-primary)]"
          >
            {block.text}
          </p>
        );
      })}

      {isStreaming && (
        <span
          aria-hidden="true"
          className="inline-block h-4 w-2 animate-pulse rounded-xs bg-[var(--accent)] align-middle"
        />
      )}
    </div>
  );
}

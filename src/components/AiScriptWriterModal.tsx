"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  X,
  Loader2,
  Wand2,
  RotateCcw,
  Check,
  AlertCircle,
  Film,
  Clock,
  Palette,
  Brain,
  ChevronDown,
  ChevronUp,
  Eye,
  Pencil,
} from "lucide-react";
import {
  getMascotName,
  setCapyAiActivity,
  updateCapyAiLabel,
  useMascotAnimal,
} from "@/lib/mascot";
import { formatScreenplayText } from "@/lib/scriptFormat";
import { CuteAnimalArt } from "./CuteAnimalArt";
import { ScreenplayPreview } from "./ScreenplayPreview";

const FORMATS = [
  "Short Film",
  "Commercial",
  "YouTube / Doc",
  "Social Reel",
  "Music Video",
] as const;

const DURATIONS = ["30 seconds", "60 seconds", "2-3 minutes", "5 minutes"] as const;

const TONES = [
  "Cinematic & Warm",
  "Moody & Neon",
  "Playful & Fast",
  "Natural Documentary",
] as const;

const STARTER_IDEAS = [
  "A 60-second morning coffee commercial about a sleepy student finding creative focus at sunrise",
  "A moody neon-lit short film where two strangers trade umbrellas at a midnight train station",
  "A cozy 90-second mini-documentary following a local ceramic artist shaping a cup from clay to glaze",
];

const BUILDING_SHOOT_STEPS = [
  "Breaking script into chronological scenes...",
  "Planning camera angles, lenses & shot sizes...",
  "Curating your 5-swatch film color palette & LUT...",
  "Building Call Sheet prep & starter budget...",
];

export interface GeneratedScriptResult {
  suggestedTitle: string;
  logline: string;
  fullScript: string;
  estimatedScenes: number;
  estimatedDurationSec: number;
}

interface Props {
  projectTitle: string;
  cameraProfile: string;
  onApplyScriptOnly: (result: {
    suggestedTitle: string;
    logline: string;
    fullScript: string;
  }) => void;
  onConfirmAndAutoGenerateAll: (result: {
    suggestedTitle: string;
    logline: string;
    fullScript: string;
  }) => Promise<void>;
  onClose: () => void;
}

function extractLiveParts(rawStream: string): {
  title: string;
  logline: string;
  body: string;
} {
  const cleaned = rawStream.replace(/^```[a-z]*\n?/i, "");
  const titleMatch = cleaned.match(/^TITLE:\s*(.+)$/im);
  const loglineMatch = cleaned.match(/^LOGLINE:\s*(.+)$/im);

  let body = "";
  const dividerIdx = cleaned.indexOf("\n---");
  if (dividerIdx !== -1) {
    body = cleaned.slice(dividerIdx + 4).replace(/^-+\s*/, "");
  } else if (cleaned.includes("[SCENE")) {
    body = cleaned.slice(cleaned.indexOf("[SCENE"));
  }

  return {
    title: titleMatch?.[1]?.trim() || "",
    logline: loglineMatch?.[1]?.trim() || "",
    body: body.trimStart(),
  };
}

export function AiScriptWriterModal({
  projectTitle,
  cameraProfile,
  onApplyScriptOnly,
  onConfirmAndAutoGenerateAll,
  onClose,
}: Props) {
  const [animal] = useMascotAnimal();
  const buddyName = getMascotName(animal);

  const [idea, setIdea] = useState("");
  const [format, setFormat] = useState<string>(FORMATS[0]);
  const [duration, setDuration] = useState<string>(DURATIONS[1]);
  const [tone, setTone] = useState<string>(TONES[0]);

  // Live streaming & thinking state
  const [generating, setGenerating] = useState(false);
  const [streamStatus, setStreamStatus] = useState<string>("");
  const [thoughtText, setThoughtText] = useState<string>("");
  const [showThinking, setShowThinking] = useState<boolean>(true);
  const [rawStreamText, setRawStreamText] = useState<string>("");

  const [buildingShoot, setBuildingShoot] = useState(false);
  const [buildStepIdx, setBuildStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [draft, setDraft] = useState<GeneratedScriptResult | null>(null);
  const [previewMode, setPreviewMode] = useState<"formatted" | "edit">("formatted");

  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const thoughtScrollRef = useRef<HTMLDivElement>(null);

  const isBusy = generating || buildingShoot;

  useEffect(() => {
    if (!buildingShoot) {
      setBuildStepIdx(0);
      return;
    }
    const id = setInterval(() => {
      setBuildStepIdx((prev) => prev + 1);
    }, 1450);
    return () => clearInterval(id);
  }, [buildingShoot]);

  // Auto-scroll thinking box & screenplay output as tokens stream live
  useEffect(() => {
    if (generating && thoughtScrollRef.current) {
      thoughtScrollRef.current.scrollTop = thoughtScrollRef.current.scrollHeight;
    }
  }, [thoughtText, generating]);

  useEffect(() => {
    if (generating && bodyScrollRef.current) {
      bodyScrollRef.current.scrollTop = bodyScrollRef.current.scrollHeight;
    }
  }, [rawStreamText, generating]);

  const liveParts = useMemo(() => extractLiveParts(rawStreamText), [rawStreamText]);

  const handleGenerate = async () => {
    const cleanIdea = idea.trim();
    if (!cleanIdea) {
      setError("Describe your film or video idea first.");
      return;
    }
    setGenerating(true);
    setError(null);
    setDraft(null);
    setThoughtText("");
    setRawStreamText("");
    setShowThinking(true);
    setPreviewMode("formatted");
    setStreamStatus(`${buddyName} is planning your story arc...`);
    setCapyAiActivity(true, "Capy is planning your script...");

    try {
      const res = await fetch("/api/ai/generate-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: cleanIdea,
          format,
          duration,
          tone,
          cameraProfile,
          title: projectTitle,
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || "Could not generate script right now.");
      }

      if (!res.body) {
        throw new Error("Streaming response unavailable.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;
      let accumulatedRaw = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() || "";

        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          let evt: {
            type?: string;
            text?: string;
            error?: string;
            suggestedTitle?: string;
            logline?: string;
            fullScript?: string;
            estimatedScenes?: number;
            estimatedDurationSec?: number;
          };
          try {
            evt = JSON.parse(jsonStr);
          } catch {
            continue;
          }

          if (evt.type === "status" && evt.text) {
            setStreamStatus(evt.text);
            updateCapyAiLabel(evt.text);
          } else if (evt.type === "thought" && evt.text) {
            setThoughtText((prev) => prev + evt.text);
          } else if (evt.type === "text" && evt.text) {
            if (!accumulatedRaw) {
              updateCapyAiLabel("Capy is writing your screenplay...");
            }
            accumulatedRaw += evt.text;
            setRawStreamText(accumulatedRaw);
          } else if (evt.type === "error") {
            throw new Error(evt.error || "Script generation failed.");
          } else if (evt.type === "done" && evt.fullScript) {
            finished = true;
            setDraft({
              suggestedTitle: evt.suggestedTitle || projectTitle || "Untitled Film",
              logline: evt.logline || "",
              fullScript: formatScreenplayText(evt.fullScript),
              estimatedScenes: evt.estimatedScenes || 4,
              estimatedDurationSec: evt.estimatedDurationSec || 60,
            });
            setShowThinking(false);
          }
        }
      }

      // Fallback if stream ended cleanly before `done` event
      if (!finished && accumulatedRaw.trim()) {
        const parts = extractLiveParts(accumulatedRaw);
        const formatted = formatScreenplayText(parts.body || accumulatedRaw);
        setDraft({
          suggestedTitle: parts.title || projectTitle || "Untitled Film",
          logline: parts.logline || "",
          fullScript: formatted,
          estimatedScenes: (formatted.match(/^\[SCENE\b/gim) || []).length || 4,
          estimatedDurationSec: 60,
        });
        setShowThinking(false);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate script."
      );
    } finally {
      setGenerating(false);
      setCapyAiActivity(false);
    }
  };

  const handleConfirmAll = async () => {
    if (!draft || !draft.fullScript.trim()) return;
    setBuildingShoot(true);
    setError(null);
    setCapyAiActivity(true, "Capy is auto-planning your whole shoot...");
    try {
      await onConfirmAndAutoGenerateAll({
        suggestedTitle: draft.suggestedTitle.trim(),
        logline: draft.logline.trim(),
        fullScript: formatScreenplayText(draft.fullScript),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Script was saved, but Auto-Plan ran into an error. Try Auto-Plan Shoot again."
      );
    } finally {
      setBuildingShoot(false);
      setCapyAiActivity(false);
    }
  };

  const activeScriptText = draft ? draft.fullScript : liveParts.body;
  const wordCount = activeScriptText
    ? activeScriptText.trim().split(/\s+/).filter(Boolean).length
    : 0;

  const buildStepText =
    BUILDING_SHOOT_STEPS[buildStepIdx % BUILDING_SHOOT_STEPS.length];

  const showingLiveOrDraft = generating || Boolean(draft);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={() => {
        if (!isBusy) onClose();
      }}
      className="fixed inset-0 z-[72] flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ type: "spring", stiffness: 380, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="glass-modal flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[28px]"
      >
        {/* Header with live AI Companion */}
        <div className="flex items-start justify-between gap-4 border-b hairline-divider px-6 py-4">
          <div className="flex items-center gap-3.5">
            <CuteAnimalArt
              framed
              mood={isBusy ? "working" : draft ? "happy" : "idle"}
              className="h-14 w-14"
            />
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                <Sparkles className="h-3.5 w-3.5" />
                {buddyName} · Script Studio
              </p>
              <h2 className="mt-0.5 text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                {buildingShoot
                  ? `${buddyName} is building your entire shoot...`
                  : generating
                    ? `${buddyName} is writing live...`
                    : draft
                      ? "Review & Confirm Your Script"
                      : "Write a Full Script from Your Idea"}
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                {buildingShoot
                  ? buildStepText
                  : generating
                    ? streamStatus || "Drafting scenes, visuals, sound & dialogue..."
                    : draft
                      ? "Read the formatted screenplay, tweak anything you like, then confirm in one click."
                      : `Tell ${buddyName} your idea and watch your screenplay come to life word-by-word.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            aria-label="Close AI script writer"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div
          ref={bodyScrollRef}
          className="min-h-0 flex-1 overflow-y-auto px-6 py-5"
        >
          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-[16px] border border-red-500/30 bg-red-500/10 px-4 py-3 text-[13px] text-red-600 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {buildingShoot ? (
            /* Full-shoot generation stage */
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="relative flex h-32 w-32 items-center justify-center">
                <CuteAnimalArt
                  framed
                  mood="working"
                  className="h-28 w-28"
                />
              </div>
              <p className="mt-4 text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                {buddyName} is auto-planning your whole shoot
              </p>
              <motion.p
                key={buildStepText}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="mt-1.5 text-[13px] text-[var(--accent)]"
              >
                {buildStepText}
              </motion.p>
              <div className="mt-6 h-2 w-60 overflow-hidden rounded-full bg-[var(--bg-subtle)] p-0.5">
                <motion.div
                  className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#60A5FA] via-[#3B82F6] to-[#2563EB]"
                  animate={{ x: ["-100%", "210%"] }}
                  transition={{
                    duration: 1.25,
                    repeat: Infinity,
                    ease: [0.45, 0, 0.55, 1],
                  }}
                />
              </div>
            </div>
          ) : !showingLiveOrDraft ? (
            /* Step 1: Brief Form */
            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-[12px] font-semibold text-[var(--text-primary)]">
                  Your Film / Video Idea
                </label>
                <textarea
                  rows={4}
                  autoFocus
                  value={idea}
                  onChange={(e) => {
                    setIdea(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Example: A warm 60-second coffee commercial following a tired designer at sunrise who brews a pour-over and finds their spark..."
                  className="w-full resize-none rounded-[18px] bg-[var(--bg-subtle)] p-4 text-[14px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                />

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {STARTER_IDEAS.map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setIdea(sample)}
                      className="max-w-full truncate rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-[11.5px] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                    >
                      Try: {sample.slice(0, 50)}...
                    </button>
                  ))}
                </div>
              </div>

              {/* Format */}
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                  <Film className="h-3.5 w-3.5" />
                  Format
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {FORMATS.map((f) => {
                    const active = format === f;
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFormat(f)}
                        className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap ${
                          active
                            ? "bg-gradient-to-r from-[#3B82F6] to-[#2563EB] text-white shadow-[0_6px_16px_rgba(37,99,235,0.28)]"
                            : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {f}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Target Length */}
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                  <Clock className="h-3.5 w-3.5" />
                  Target Length
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DURATIONS.map((d) => {
                    const active = duration === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDuration(d)}
                        className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap ${
                          active
                            ? "bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent-border)]"
                            : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tone / Visual Vibe */}
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                  <Palette className="h-3.5 w-3.5" />
                  Visual Tone
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {TONES.map((t) => {
                    const active = tone === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTone(t)}
                        className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap ${
                          active
                            ? "bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent-border)]"
                            : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Step 2: Live Thinking + Live Word-by-Word Screenplay Stream + Editable Review */
            <div className="space-y-4">
              {/* Collapsible Live Thinking Box */}
              {(generating || thoughtText.trim()) && (
                <div className="overflow-hidden rounded-[18px] border border-[var(--accent-border)] bg-[var(--accent-soft)]/50">
                  <button
                    type="button"
                    onClick={() => setShowThinking((v) => !v)}
                    className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left"
                  >
                    <span className="flex items-center gap-2 text-[12px] font-semibold text-[var(--accent)]">
                      <Brain
                        className={`h-3.5 w-3.5 ${generating && !liveParts.body ? "animate-pulse" : ""}`}
                      />
                      {generating && !liveParts.body
                        ? `${buddyName} is thinking...`
                        : generating
                          ? `${buddyName}'s creative notes (writing live...)`
                          : `${buddyName}'s thinking process`}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
                      {showThinking ? "Hide" : "Show"}
                      {showThinking ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {showThinking && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div
                          ref={thoughtScrollRef}
                          className="max-h-36 overflow-y-auto border-t hairline-divider px-4 py-3 text-[12.5px] leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap"
                        >
                          {thoughtText.trim() ? (
                            thoughtText.trim()
                          ) : (
                            <span className="flex items-center gap-2 italic">
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                              {streamStatus || "Structuring scenes, visual framing, audio cues & natural voiceover pacing..."}
                            </span>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Title & Logline Cards (live while streaming, editable once finished) */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[16px] bg-[var(--bg-subtle)] px-3.5 py-2.5">
                  <label className="block text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                    Suggested Title
                  </label>
                  {draft ? (
                    <input
                      type="text"
                      value={draft.suggestedTitle}
                      onChange={(e) =>
                        setDraft((prev) =>
                          prev ? { ...prev, suggestedTitle: e.target.value } : null
                        )
                      }
                      className="mt-1 w-full bg-transparent text-[14px] font-semibold text-[var(--text-primary)] focus:outline-none"
                    />
                  ) : (
                    <p className="mt-1 text-[14px] font-semibold text-[var(--text-primary)]">
                      {liveParts.title || (
                        <span className="text-[var(--text-secondary)] opacity-60">
                          Naming film...
                        </span>
                      )}
                    </p>
                  )}
                </div>

                <div className="rounded-[16px] bg-[var(--bg-subtle)] px-3.5 py-2.5">
                  <label className="block text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                    Logline
                  </label>
                  {draft ? (
                    <input
                      type="text"
                      value={draft.logline}
                      onChange={(e) =>
                        setDraft((prev) =>
                          prev ? { ...prev, logline: e.target.value } : null
                        )
                      }
                      className="mt-1 w-full bg-transparent text-[13.5px] text-[var(--text-primary)] focus:outline-none"
                    />
                  ) : (
                    <p className="mt-1 text-[13.5px] text-[var(--text-primary)]">
                      {liveParts.logline || (
                        <span className="text-[var(--text-secondary)] opacity-60">
                          Crafting logline...
                        </span>
                      )}
                    </p>
                  )}
                </div>
              </div>

              {/* Screenplay Toolbar: Formatted View vs Edit Text */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                    {generating ? "Writing Screenplay Live" : "Screenplay"}
                  </span>
                  <span className="font-mono text-[11.5px] tabular-nums text-[var(--text-secondary)]">
                    {wordCount} words
                  </span>
                </div>

                {draft && (
                  <div className="inline-flex rounded-full bg-[var(--bg-subtle)] p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewMode("formatted")}
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium ${
                        previewMode === "formatted"
                          ? "bg-[var(--bg-surface-solid)] text-[var(--accent)] shadow-xs"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Eye className="h-3 w-3" />
                      Formatted
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode("edit")}
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium ${
                        previewMode === "edit"
                          ? "bg-[var(--bg-surface-solid)] text-[var(--accent)] shadow-xs"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Pencil className="h-3 w-3" />
                      Edit Text
                    </button>
                  </div>
                )}
              </div>

              {/* Formatted Visual Screenplay OR Raw Multi-Line Editor */}
              {draft && previewMode === "edit" ? (
                <textarea
                  rows={14}
                  value={draft.fullScript}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev ? { ...prev, fullScript: e.target.value } : null
                    )
                  }
                  className="w-full resize-y rounded-[18px] bg-[var(--bg-subtle)] p-4 font-mono text-[13px] leading-[1.75] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                />
              ) : (
                <ScreenplayPreview
                  text={activeScriptText}
                  isStreaming={generating}
                  emptyMessage={
                    generating
                      ? `${buddyName} is organizing the opening scene...`
                      : "Your formatted script will appear here..."
                  }
                />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t hairline-divider px-6 py-4">
          {!showingLiveOrDraft ? (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={onClose}
                className="rounded-full px-4 py-2 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBusy || !idea.trim()}
                onClick={() => void handleGenerate()}
                className="flex min-h-[42px] items-center gap-2 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-5 text-[13.5px] font-semibold text-white shadow-[0_8px_22px_rgba(37,99,235,0.32)] hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
              >
                <Wand2 className="h-4 w-4" />
                Write Full Script
              </button>
            </>
          ) : generating ? (
            <div className="flex w-full items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--accent)]">
                <Loader2 className="h-4 w-4 animate-spin" />
                {streamStatus || `${buddyName} is writing your script live...`}
              </span>
              <span className="font-mono text-[11.5px] tabular-nums text-[var(--text-secondary)]">
                {wordCount} words written
              </span>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setDraft(null);
                  setRawStreamText("");
                  setThoughtText("");
                  setError(null);
                }}
                className="flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3.5 py-2 text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Change Idea
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy || !draft}
                  onClick={() => {
                    if (!draft) return;
                    onApplyScriptOnly({
                      suggestedTitle: draft.suggestedTitle.trim(),
                      logline: draft.logline.trim(),
                      fullScript: formatScreenplayText(draft.fullScript),
                    });
                    onClose();
                  }}
                  className="rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] disabled:opacity-40 whitespace-nowrap"
                >
                  Use Script Only
                </button>
                <button
                  type="button"
                  disabled={isBusy || !draft}
                  onClick={() => void handleConfirmAll()}
                  className="flex min-h-[42px] items-center gap-2 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-5 text-[13px] font-semibold text-white shadow-[0_8px_22px_rgba(37,99,235,0.34)] hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
                >
                  {buildingShoot ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Building Shoot...
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" />
                      Confirm & Auto-Gen Everything
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

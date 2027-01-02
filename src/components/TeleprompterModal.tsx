"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Play,
  Pause,
  RotateCcw,
  FlipHorizontal2,
  Mic,
  MicOff,
  Minus,
  Plus,
  AlignCenter,
  Eye,
  EyeOff,
  Timer,
  Loader2,
  ShieldAlert,
  RefreshCw,
} from "lucide-react";
import { Project } from "@/lib/types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function normalizeWord(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9\u00C0-\u024F\u0E00-\u0E7F\u1780-\u17FF]/g, "");
}

const COMMON_STOPWORDS = new Set([
  "a", "an", "the", "to", "of", "in", "on", "is", "it", "and", "or", "we", "i",
  "you", "he", "she", "they", "for", "at", "by", "as", "be", "do", "so", "my",
  "no", "up", "if", "me", "us", "am", "are", "was", "were", "with", "from",
  "this", "that", "but", "not", "can", "will", "all", "one", "out", "just",
  "like", "now", "its", "our", "your", "have", "has", "had", "been",
]);

function isEditDistanceAtMostOne(a: string, b: string): boolean {
  const lenDiff = Math.abs(a.length - b.length);
  if (lenDiff > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      edits++;
      if (edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else {
        i++;
        j++;
      }
    }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}

function wordsMatch(spoken: string, script: string): boolean {
  if (!spoken || !script) return false;
  if (spoken === script) return true;
  if (spoken.length >= 4 && script.length >= 4) {
    if (
      script.startsWith(spoken.slice(0, 4)) &&
      Math.abs(spoken.length - script.length) <= 3
    ) {
      return true;
    }
    if (
      spoken.startsWith(script.slice(0, 4)) &&
      Math.abs(spoken.length - script.length) <= 3
    ) {
      return true;
    }
    if (spoken.length >= 5 && script.length >= 5 && isEditDistanceAtMostOne(spoken, script)) {
      return true;
    }
  }
  return false;
}

interface SpokenSlot {
  wordIndex: number;
  norm: string;
}

/**
 * Nearest-first phrase-anchored teleprompter matcher:
 * 1) Checks 2-word consecutive phrases (bigrams) within a tight 14-word window ahead
 *    so repeated single words never skip sentences.
 * 2) Falls back to tight sequential 1-3 word stepping (blocking stopwords beyond +1).
 */
function findNextVoiceMatch(
  slots: SpokenSlot[],
  currentWordIndex: number,
  spokenTokens: string[]
): number {
  if (slots.length === 0 || spokenTokens.length === 0) return -1;

  // Locate current cursor inside spoken-only slots
  let currentSlot = -1;
  for (let i = 0; i < slots.length; i++) {
    if (slots[i].wordIndex <= currentWordIndex) {
      currentSlot = i;
    } else {
      break;
    }
  }

  const nextStart = currentSlot + 1;
  if (nextStart >= slots.length) return -1;

  const recent = spokenTokens.slice(-8);

  // PASS 1: 2-word phrase lock (nearest-first within next 14 spoken words)
  if (recent.length >= 2) {
    const phraseWindowEnd = Math.min(slots.length - 1, nextStart + 13);
    // Check from closest script position forward so we never jump over a nearer match
    for (let pos = Math.max(1, nextStart); pos <= phraseWindowEnd; pos++) {
      const currScript = slots[pos].norm;
      const prevScript = slots[pos - 1].norm;
      for (let r = recent.length - 1; r >= 1; r--) {
        if (
          wordsMatch(recent[r], currScript) &&
          wordsMatch(recent[r - 1], prevScript)
        ) {
          return slots[pos].wordIndex;
        }
      }
    }
  }

  // PASS 2: Tight sequential single-word step (max +3 words ahead, closest-first)
  const lastSpoken = recent[recent.length - 1];
  const prevSpoken = recent.length >= 2 ? recent[recent.length - 2] : "";
  const tightEnd = Math.min(slots.length - 1, nextStart + 2);

  for (let pos = nextStart; pos <= tightEnd; pos++) {
    const offset = pos - currentSlot; // 1, 2, or 3
    const candidate = slots[pos].norm;
    const isContentWord = candidate.length >= 3 && !COMMON_STOPWORDS.has(candidate);

    // At +1 (the exact next word), allow any word match.
    // At +2 or +3, require a distinctive content word so filler words never skip ahead.
    if (offset === 1 || isContentWord) {
      if (
        wordsMatch(lastSpoken, candidate) ||
        (prevSpoken && offset === 1 && wordsMatch(prevSpoken, candidate))
      ) {
        return slots[pos].wordIndex;
      }
    }
  }

  return -1;
}

type BrowserHint = "ios-safari" | "mac-safari" | "chrome-edge" | "other";

function detectBrowserHint(): BrowserHint {
  if (typeof navigator === "undefined") return "chrome-edge";
  const ua = navigator.userAgent || "";
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/Chrome|CriOS|Edg|FxiOS/i.test(ua);
  if (isIOS && isSafari) return "ios-safari";
  if (isSafari) return "mac-safari";
  if (/Chrome|Edg|CriOS|Brave/i.test(ua)) return "chrome-edge";
  return "other";
}

type MarginMode = "narrow" | "medium" | "wide";

const MARGIN_CLASS: Record<MarginMode, string> = {
  narrow: "max-w-[540px]",
  medium: "max-w-[760px]",
  wide: "max-w-[1040px]",
};

interface Props {
  project: Project;
  initialSource?: string; // "full" or sceneId
  onClose: () => void;
}

export function TeleprompterModal({
  project,
  initialSource = "full",
  onClose,
}: Props) {
  const [source, setSource] = useState<string>(initialSource);
  const [isPlaying, setIsPlaying] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [useCountdown, setUseCountdown] = useState(true);
  const [speed, setSpeed] = useState(1.2); // 0.3 to 4.0
  const [fontSize, setFontSize] = useState(48); // px
  const [marginMode, setMarginMode] = useState<MarginMode>("medium");
  const [mirrored, setMirrored] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [showControls, setShowControls] = useState(true);

  // Voice-Follow state
  const [voiceActive, setVoiceActive] = useState(false);
  const [micRequesting, setMicRequesting] = useState(false);
  const [showMicGuide, setShowMicGuide] = useState(false);
  const [micBlockedReason, setMicBlockedReason] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [activeWordIdx, setActiveWordIdx] = useState<number>(-1);
  const [lastHeard, setLastHeard] = useState<string>("");
  const browserHint = useMemo(() => detectBrowserHint(), []);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const scrollPosRef = useRef<number>(0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceActiveRef = useRef(false);
  const activeWordIdxRef = useRef(-1);

  useEffect(() => {
    voiceActiveRef.current = voiceActive;
  }, [voiceActive]);

  useEffect(() => {
    activeWordIdxRef.current = activeWordIdx;
  }, [activeWordIdx]);

  // Build active script text from selected source
  const scriptText = useMemo(() => {
    if (source !== "full") {
      const sc = project.scenes.find((s) => s.id === source);
      if (sc) {
        const body = sc.scriptText.trim();
        return body || sc.title || "";
      }
    }
    const full = (project.fullScript || "").trim();
    if (full) return full;
    // Smart fallback: compile scenes if Full Script is empty
    return project.scenes
      .map((sc, idx) => {
        const header = `SCENE ${idx + 1} — ${sc.title}`;
        const body = sc.scriptText.trim();
        return body ? `${header}\n\n${body}` : header;
      })
      .join("\n\n\n");
  }, [project.fullScript, project.scenes, source]);

  // Tokenize paragraphs & words for Voice-Follow highlighting
  const paragraphs = useMemo(() => {
    const rawLines = scriptText.split(/\n/);
    let wordCounter = 0;
    const allNormalizedWords: string[] = [];
    const spokenSlots: SpokenSlot[] = [];

    const parsed = rawLines.map((line) => {
      const trimmed = line.trim();
      if (!trimmed) {
        return { isEmpty: true, isHeading: false, tokens: [] as { text: string; wordIndex: number }[] };
      }
      const isHeading =
        /^(\[SCENE|SCENE\s+\d|INT\.|EXT\.|---)/i.test(trimmed) ||
        (trimmed.length <= 42 && trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed));

      const rawTokens = trimmed.split(/\s+/);
      let insideParen = false;
      const tokens = rawTokens.map((t) => {
        const idx = wordCounter++;
        const norm = normalizeWord(t);
        allNormalizedWords.push(norm);

        // Skip bracketed cues like [BEAT] or (softly) and scene headings from voice matching
        const startsCue = t.startsWith("(") || t.startsWith("[");
        const endsCue = t.endsWith(")") || t.endsWith("]");
        const isCueToken = startsCue || insideParen;
        if (startsCue && !endsCue) insideParen = true;
        if (endsCue) insideParen = false;

        if (!isHeading && !isCueToken && norm.length > 0) {
          spokenSlots.push({ wordIndex: idx, norm });
        }

        return { text: t, wordIndex: idx };
      });
      return { isEmpty: false, isHeading, tokens };
    });

    return { parsed, allNormalizedWords, spokenSlots };
  }, [scriptText]);

  const stopVoiceFollow = useCallback(() => {
    voiceActiveRef.current = false;
    setVoiceActive(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
  }, []);

  const resetToTop = useCallback(() => {
    setIsPlaying(false);
    setCountdown(null);
    setActiveWordIdx(-1);
    activeWordIdxRef.current = -1;
    setLastHeard("");
    scrollPosRef.current = 0;
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  // Reset scroll when switching script source
  useEffect(() => {
    resetToTop();
  }, [source, resetToTop]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      stopVoiceFollow();
    };
  }, [stopVoiceFollow]);

  // Smooth 60fps auto-scroll loop
  useEffect(() => {
    if (!isPlaying || countdown !== null) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameRef.current = null;
      return;
    }

    const container = scrollContainerRef.current;
    if (!container) return;
    scrollPosRef.current = container.scrollTop;

    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dtSec = Math.min(0.1, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      // Scale px/sec gently with font size so reading cadence stays natural
      const pxPerSec = speed * 42 * (fontSize / 48);
      scrollPosRef.current += pxPerSec * dtSec;
      container.scrollTop = scrollPosRef.current;

      const maxScroll = container.scrollHeight - container.clientHeight;
      if (scrollPosRef.current >= maxScroll - 2) {
        setIsPlaying(false);
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameRef.current = null;
    };
  }, [isPlaying, countdown, speed, fontSize]);

  // 3-2-1 Countdown timer
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      setIsPlaying(true);
      return;
    }
    const id = setTimeout(() => {
      setCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 750);
    return () => clearTimeout(id);
  }, [countdown]);

  const togglePlay = useCallback(() => {
    if (countdown !== null) {
      setCountdown(null);
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    // Pause voice-follow if switching to timed auto-scroll
    if (voiceActiveRef.current) {
      stopVoiceFollow();
    }
    const atTop = (scrollContainerRef.current?.scrollTop || 0) < 20;
    if (useCountdown && atTop) {
      setCountdown(3);
    } else {
      setIsPlaying(true);
    }
  }, [countdown, isPlaying, useCountdown, stopVoiceFollow]);

  const scrollToWordIndex = useCallback((wordIdx: number) => {
    const container = scrollContainerRef.current;
    const span = wordRefs.current[wordIdx];
    if (!container || !span) return;
    const containerRect = container.getBoundingClientRect();
    const spanRect = span.getBoundingClientRect();
    // Place active word comfortably at the 34% eye-line guide
    const targetGuideY = containerRect.top + containerRect.height * 0.34;
    const delta = spanRect.top - targetGuideY;
    if (Math.abs(delta) > 12) {
      const nextTop = Math.max(0, container.scrollTop + delta);
      scrollPosRef.current = nextTop;
      container.scrollTo({ top: nextTop, behavior: "smooth" });
    }
  }, []);

  const startVoiceFollow = useCallback(async () => {
    setVoiceError(null);
    setMicBlockedReason(null);

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError(
        "Voice Follow requires Chrome, Edge, or Safari. Timed Auto-Scroll works everywhere."
      );
      return;
    }

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setMicBlockedReason(
        "Microphone access requires a secure HTTPS connection. You can still use timed Auto-Scroll right now."
      );
      setShowMicGuide(true);
      return;
    }

    setIsPlaying(false);
    setCountdown(null);

    // Explicitly trigger the browser's native "Allow microphone?" popup first
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      setMicRequesting(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Release the temporary mic stream immediately so SpeechRecognition can bind cleanly
        stream.getTracks().forEach((track) => track.stop());
        setShowMicGuide(false);
      } catch (err) {
        setMicRequesting(false);
        const name = err instanceof Error ? err.name : "";
        if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setMicBlockedReason(
            "No microphone was found on this device. Plug in a mic or switch to timed Auto-Scroll."
          );
        } else if (name === "NotReadableError" || name === "TrackStartError") {
          setMicBlockedReason(
            "Your microphone is busy in another app. Close the other app and tap Try Again."
          );
        } else {
          setMicBlockedReason(
            "Your browser blocked the microphone popup. Follow the quick 2-step guide below to allow it."
          );
        }
        setShowMicGuide(true);
        return;
      }
      setMicRequesting(false);
    }

    try {
      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang =
        typeof navigator !== "undefined" && navigator.language
          ? navigator.language
          : "en-US";

      recognition.onresult = (event) => {
        const slots = paragraphs.spokenSlots;
        if (slots.length === 0) return;

        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += " " + event.results[i][0].transcript;
        }
        const cleanSpoken = transcript.trim();
        if (!cleanSpoken) return;
        setLastHeard(cleanSpoken.slice(-48));

        const spokenTokens = cleanSpoken
          .split(/\s+/)
          .map(normalizeWord)
          .filter((w) => w.length >= 1);
        if (spokenTokens.length === 0) return;

        const nextWordIndex = findNextVoiceMatch(
          slots,
          activeWordIdxRef.current,
          spokenTokens
        );

        if (nextWordIndex > activeWordIdxRef.current) {
          activeWordIdxRef.current = nextWordIndex;
          setActiveWordIdx(nextWordIndex);
          scrollToWordIndex(nextWordIndex);
        }
      };

      recognition.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          setMicBlockedReason(
            "Speech recognition needs microphone access. Follow the quick steps below or tap Try Again."
          );
          setShowMicGuide(true);
          stopVoiceFollow();
        } else if (ev.error !== "no-speech" && ev.error !== "aborted") {
          setVoiceError(`Mic paused (${ev.error}). You can switch to Auto-Scroll anytime.`);
        }
      };

      recognition.onend = () => {
        // Keep listening continuously if still enabled
        if (voiceActiveRef.current && recognitionRef.current) {
          try {
            recognitionRef.current.start();
          } catch {
            stopVoiceFollow();
          }
        }
      };

      recognitionRef.current = recognition;
      voiceActiveRef.current = true;
      setVoiceActive(true);
      setShowMicGuide(false);
      recognition.start();
    } catch {
      setVoiceError("Could not start microphone listener. Try timed Auto-Scroll instead.");
      stopVoiceFollow();
    }
  }, [paragraphs.spokenSlots, scrollToWordIndex, stopVoiceFollow]);

  const toggleVoiceFollow = () => {
    if (micRequesting) return;
    if (voiceActive) {
      stopVoiceFollow();
    } else {
      void startVoiceFollow();
    }
  };

  // Keyboard / Bluetooth clicker shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "SELECT" || target.tagName === "INPUT")) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSpeed((s) => Math.min(4, Number((s + 0.2).toFixed(1))));
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSpeed((s) => Math.max(0.3, Number((s - 0.2).toFixed(1))));
      } else if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        resetToTop();
      } else if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        setMirrored((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlay, onClose, resetToTop]);

  const estWords = paragraphs.allNormalizedWords.length;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[75] flex flex-col bg-[#08090B] text-white select-none"
    >
      {/* Top Broadcast Bar */}
      <div
        className={`z-20 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0D0F13]/95 px-4 py-3 backdrop-blur-md transition-opacity duration-200 sm:px-6 ${
          showControls ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-400">
            Teleprompter
          </span>
          <select
            aria-label="Select script source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="max-w-[240px] rounded-full bg-white/10 px-3.5 py-1.5 text-[12.5px] font-medium text-white focus:outline-none focus:ring-2 focus:ring-blue-500/60"
          >
            <option value="full" className="bg-[#12141A] text-white">
              Full Script ({estWords} words)
            </option>
            {project.scenes.map((sc, idx) => (
              <option
                key={sc.id}
                value={sc.id}
                className="bg-[#12141A] text-white"
              >
                {String(idx + 1).padStart(2, "0")}. {sc.title || "Untitled Scene"}
              </option>
            ))}
          </select>

          {voiceActive && (
            <span className="flex items-center gap-1.5 text-[12px] font-medium text-emerald-400">
              <Mic className="h-3.5 w-3.5 animate-pulse" />
              Listening{lastHeard ? ` · "${lastHeard}"` : "..."}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowControls(false)}
            title="Hide chrome while filming"
            className="flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-[12px] font-medium text-white/80 hover:bg-white/15 hover:text-white whitespace-nowrap"
          >
            <EyeOff className="h-3.5 w-3.5" />
            Hide UI
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close teleprompter"
            className="flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-[12.5px] font-medium text-white hover:bg-white/20 whitespace-nowrap"
          >
            <X className="h-4 w-4" />
            Exit
          </button>
        </div>
      </div>

      {/* Floating Restore UI Chip when controls are hidden */}
      {!showControls && (
        <button
          type="button"
          onClick={() => setShowControls(true)}
          className="fixed right-4 top-4 z-30 flex h-9 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-[12px] font-medium text-white/90 backdrop-blur-md hover:bg-white/25"
        >
          <Eye className="h-3.5 w-3.5" />
          Show Controls
        </button>
      )}

      {/* Voice Follow Error Notice */}
      {voiceError && showControls && (
        <div className="z-20 flex items-center justify-between gap-2 border-b border-amber-500/25 bg-amber-500/15 px-5 py-2 text-[12px] text-amber-200">
          <span>{voiceError}</span>
          <button
            type="button"
            onClick={() => setVoiceError(null)}
            aria-label="Dismiss voice notice"
            className="rounded-full p-1 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Reading Viewport */}
      <div className="relative flex-1 overflow-hidden">
        {/* Eye-Line Center Reading Guide (34% from top, close to camera lens) */}
        {showGuide && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[34%] z-10 -translate-y-1/2"
          >
            <div className="mx-auto flex max-w-[1160px] items-center px-3 sm:px-6">
              <span className="h-0 w-0 border-y-[8px] border-l-[12px] border-y-transparent border-l-blue-400" />
              <div className="mx-2 h-16 flex-1 rounded-xl border-y border-blue-400/35 bg-blue-500/[0.06]" />
              <span className="h-0 w-0 border-y-[8px] border-r-[12px] border-y-transparent border-r-blue-400" />
            </div>
          </div>
        )}

        {/* Top & Bottom Soft Vignette Gradients */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-[#08090B] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-28 bg-gradient-to-t from-[#08090B] to-transparent"
        />

        {/* 3-2-1 Countdown Overlay */}
        <AnimatePresence>
          {countdown !== null && countdown > 0 && (
            <motion.div
              key={countdown}
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.25 }}
              transition={{ duration: 0.25 }}
              className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/45 backdrop-blur-xs"
            >
              <span className="font-mono text-[120px] font-bold leading-none tabular-nums text-white drop-shadow-[0_10px_30px_rgba(37,99,235,0.55)]">
                {countdown}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Interactive Microphone Permission Helper Card */}
        <AnimatePresence>
          {showMicGuide && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowMicGuide(false)}
              className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-[24px] border border-white/15 bg-[#12151C] p-6 text-white shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                      <ShieldAlert className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-[16px] font-semibold tracking-[-0.01em]">
                        Allow Microphone for Voice Follow
                      </h3>
                      <p className="mt-0.5 text-[12.5px] text-white/65">
                        {micBlockedReason ||
                          "Voice Follow listens locally so the script scrolls as you speak."}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMicGuide(false)}
                    aria-label="Close microphone guide"
                    className="rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Tailored 2-step guide */}
                <div className="mt-5 space-y-2.5 rounded-[16px] border border-white/10 bg-white/[0.04] p-4 text-[13px] leading-relaxed text-white/85">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-blue-400">
                    Quick Fix ({browserHint === "ios-safari"
                      ? "iPhone / iPad Safari"
                      : browserHint === "mac-safari"
                        ? "Mac Safari"
                        : "Chrome / Edge"})
                  </p>
                  {browserHint === "ios-safari" ? (
                    <ol className="list-decimal space-y-1.5 pl-4 text-white/80">
                      <li>
                        Tap <strong className="text-white">aA</strong> (or the settings icon) in Safari&apos;s address bar, then tap <strong className="text-white">Website Settings</strong>.
                      </li>
                      <li>
                        Set <strong className="text-white">Microphone</strong> to <strong className="text-emerald-400">Allow</strong>, then tap <strong className="text-white">Request Mic Again</strong> below.
                      </li>
                    </ol>
                  ) : browserHint === "mac-safari" ? (
                    <ol className="list-decimal space-y-1.5 pl-4 text-white/80">
                      <li>
                        Click <strong className="text-white">Safari → Settings for This Website</strong> in the top menu bar (or right-click the address bar).
                      </li>
                      <li>
                        Change <strong className="text-white">Microphone</strong> to <strong className="text-emerald-400">Allow</strong>, then click <strong className="text-white">Request Mic Again</strong> below.
                      </li>
                    </ol>
                  ) : (
                    <ol className="list-decimal space-y-1.5 pl-4 text-white/80">
                      <li>
                        Click the <strong className="text-white">Tune / Lock icon</strong> on the left side of your browser&apos;s address bar.
                      </li>
                      <li>
                        Turn <strong className="text-white">Microphone</strong> <strong className="text-emerald-400">ON (Allow)</strong>, then click <strong className="text-white">Request Mic Again</strong> below.
                      </li>
                    </ol>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={micRequesting}
                    onClick={() => void startVoiceFollow()}
                    className="flex flex-1 min-h-[44px] items-center justify-center gap-2 rounded-full bg-blue-600 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60 whitespace-nowrap"
                  >
                    {micRequesting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    {micRequesting ? "Waiting for Allow..." : "Request Mic Again"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMicGuide(false);
                      togglePlay();
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-white/10 px-4 text-[13px] font-medium text-white hover:bg-white/15 whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Use Auto-Scroll
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scrollable Script Text */}
        <div
          ref={scrollContainerRef}
          onScroll={(e) => {
            if (!isPlaying) {
              scrollPosRef.current = e.currentTarget.scrollTop;
            }
          }}
          onClick={() => {
            if (!voiceActive) togglePlay();
          }}
          className="h-full w-full overflow-y-auto px-6 sm:px-10 cursor-pointer"
        >
          <div
            className={`mx-auto pt-[32vh] pb-[65vh] transition-transform duration-200 ${
              MARGIN_CLASS[marginMode]
            } ${mirrored ? "-scale-x-100" : ""}`}
          >
            {!scriptText.trim() ? (
              <div className="py-12 text-center text-[20px] text-white/55">
                No script text in this selection yet. Write your lines in the Script tab first.
              </div>
            ) : (
              <div
                style={{
                  fontSize: `${fontSize}px`,
                  lineHeight: 1.48,
                }}
                className="space-y-6 font-medium tracking-[-0.015em] text-white"
              >
                {paragraphs.parsed.map((para, pIdx) => {
                  if (para.isEmpty) {
                    return <div key={pIdx} className="h-3" />;
                  }
                  return (
                    <p
                      key={pIdx}
                      className={
                        para.isHeading
                          ? "font-mono text-[0.56em] uppercase tracking-[0.14em] text-blue-400"
                          : ""
                      }
                    >
                      {para.tokens.map((tok, tIdx) => {
                        const isSpoken =
                          voiceActive &&
                          activeWordIdx >= 0 &&
                          tok.wordIndex <= activeWordIdx;
                        const isCurrent =
                          voiceActive && tok.wordIndex === activeWordIdx;
                        return (
                          <span
                            key={tok.wordIndex}
                            ref={(el) => {
                              wordRefs.current[tok.wordIndex] = el;
                            }}
                            onClick={(e) => {
                              if (!voiceActive) return;
                              e.stopPropagation();
                              activeWordIdxRef.current = tok.wordIndex;
                              setActiveWordIdx(tok.wordIndex);
                              scrollToWordIndex(tok.wordIndex);
                            }}
                            className={`transition-colors duration-150 ${
                              isCurrent
                                ? "rounded bg-blue-500/35 px-1 text-white"
                                : isSpoken
                                  ? "text-white/40"
                                  : "text-white"
                            }`}
                          >
                            {tok.text}
                            {tIdx < para.tokens.length - 1 ? " " : ""}
                          </span>
                        );
                      })}
                    </p>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Teleprompter Controls Dock */}
      <div
        className={`z-20 border-t border-white/10 bg-[#0D0F13]/95 px-4 py-3 backdrop-blur-md transition-opacity duration-200 sm:px-6 ${
          showControls ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          {/* Transport Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="flex h-11 min-w-[116px] items-center justify-center gap-2 rounded-full bg-blue-600 px-5 text-[13.5px] font-semibold text-white transition-transform hover:bg-blue-500 active:scale-95 whitespace-nowrap"
            >
              {isPlaying || countdown !== null ? (
                <>
                  <Pause className="h-4 w-4" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Roll Script
                </>
              )}
            </button>

            <button
              type="button"
              disabled={micRequesting}
              onClick={toggleVoiceFollow}
              title="Listen with mic and auto-advance as you speak"
              className={`flex h-11 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium transition-colors whitespace-nowrap disabled:opacity-70 ${
                voiceActive
                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/50"
                  : micRequesting
                    ? "bg-blue-500/25 text-blue-200 ring-1 ring-blue-400/50"
                    : "bg-white/10 text-white/85 hover:bg-white/15"
              }`}
            >
              {micRequesting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : voiceActive ? (
                <Mic className="h-4 w-4" />
              ) : (
                <MicOff className="h-4 w-4" />
              )}
              {micRequesting ? "Allow Mic..." : "Voice Follow"}
            </button>

            <button
              type="button"
              onClick={resetToTop}
              title="Reset to top (R)"
              aria-label="Reset script to top"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white/85 hover:bg-white/15"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          {/* Speed Slider */}
          <div className="flex items-center gap-2.5 rounded-full bg-white/10 px-4 py-2">
            <span className="text-[11.5px] font-medium text-white/65">
              Speed
            </span>
            <input
              type="range"
              min={0.3}
              max={4}
              step={0.1}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              aria-label="Scroll speed"
              className="w-24 accent-blue-500 sm:w-32"
            />
            <span className="w-9 text-right font-mono text-[12px] font-semibold tabular-nums text-white">
              {speed.toFixed(1)}x
            </span>
          </div>

          {/* Typography, Margin, Countdown, Guide & Mirror Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Font size */}
            <div className="flex items-center gap-1 rounded-full bg-white/10 p-1">
              <button
                type="button"
                onClick={() => setFontSize((f) => Math.max(24, f - 4))}
                aria-label="Smaller text"
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-10 text-center font-mono text-[11.5px] tabular-nums text-white/85">
                {fontSize}px
              </span>
              <button
                type="button"
                onClick={() => setFontSize((f) => Math.min(88, f + 4))}
                aria-label="Larger text"
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Reading Width */}
            <button
              type="button"
              onClick={() =>
                setMarginMode((m) =>
                  m === "narrow" ? "medium" : m === "medium" ? "wide" : "narrow"
                )
              }
              title="Cycle text column width (Narrow keeps eyes centered on camera)"
              className="flex h-10 items-center gap-1.5 rounded-full bg-white/10 px-3 text-[12px] font-medium text-white/85 hover:bg-white/15 whitespace-nowrap"
            >
              <AlignCenter className="h-3.5 w-3.5" />
              {marginMode === "narrow"
                ? "Narrow"
                : marginMode === "medium"
                  ? "Medium"
                  : "Wide"}
            </button>

            {/* 3-2-1 Countdown toggle */}
            <button
              type="button"
              onClick={() => setUseCountdown((v) => !v)}
              title="Toggle 3-2-1 countdown before scrolling"
              className={`flex h-10 items-center gap-1 rounded-full px-3 text-[12px] font-medium transition-colors whitespace-nowrap ${
                useCountdown
                  ? "bg-blue-500/20 text-blue-300"
                  : "bg-white/10 text-white/60 hover:text-white"
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              3-2-1
            </button>

            {/* Eye-Line Guide toggle */}
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              title="Toggle eye-line reading guide"
              className={`flex h-10 items-center gap-1 rounded-full px-3 text-[12px] font-medium transition-colors whitespace-nowrap ${
                showGuide
                  ? "bg-blue-500/20 text-blue-300"
                  : "bg-white/10 text-white/60 hover:text-white"
              }`}
            >
              Guide
            </button>

            {/* Mirror toggle for beam-splitter glass */}
            <button
              type="button"
              onClick={() => setMirrored((v) => !v)}
              title="Mirror text horizontally for teleprompter glass (M)"
              className={`flex h-10 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-colors whitespace-nowrap ${
                mirrored
                  ? "bg-blue-500/20 text-blue-300 ring-1 ring-blue-400/50"
                  : "bg-white/10 text-white/85 hover:bg-white/15"
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              Mirror
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

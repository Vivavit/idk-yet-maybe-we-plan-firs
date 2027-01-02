"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Coffee, EyeOff, Moon, Sun, Citrus } from "lucide-react";
import {
  subscribeCapyAiActivity,
  subscribeCapyCommands,
  useCapyMode,
} from "@/lib/mascot";
import { CuteAnimalArt, MascotMood } from "./CuteAnimalArt";

const ROAM_QUOTES = [
  "Don't forget 30 seconds of room tone!",
  "Golden hour waits for no one.",
  "A tight close-up fixes almost anything.",
  "Check your focus before rolling take two.",
  "Good sound makes footage feel 4K.",
  "Breathe—even great films start messy.",
  "Back up those SD cards tonight!",
  "Try shooting one wide establishing frame.",
  "Let the actor hold the beat 2 seconds longer.",
  "Natural window light is free cinema.",
  "Hydrate the crew, keep spirits warm.",
];

const PET_QUOTES = [
  "Hehe, thanks! Ready for take one.",
  "Soft ears, sharp lens!",
  "Good luck charm activated!",
  "That's a wrap-worthy head pat.",
  "Staying chill on set with you.",
];

const YUZU_QUOTES = [
  "Mmm! Bright golden yuzu vibes.",
  "Citrus boost for creative framing!",
  "Yuzu acquired. Mood: 100% cinematic.",
];

const COFFEE_QUOTES = [
  "Warm pour-over! Zoomies mode on.",
  "Espresso hit—let's storyboard faster!",
  "Nothing beats morning set coffee.",
];

const CAPY_W = 92;
const CAPY_H = 84;

function pickRandom<T>(arr: T[], prev?: T): T {
  if (arr.length <= 1) return arr[0];
  let candidate = arr[Math.floor(Math.random() * arr.length)];
  if (prev !== undefined && candidate === prev) {
    candidate = arr[(arr.indexOf(prev) + 1) % arr.length];
  }
  return candidate;
}

function clampPos(x: number, y: number, vw: number, vh: number) {
  const minX = 16;
  const maxX = Math.max(minX, vw - CAPY_W - 16);
  const minY = 72;
  const maxY = Math.max(minY, vh - CAPY_H - 20);
  return {
    x: Math.min(Math.max(x, minX), maxX),
    y: Math.min(Math.max(y, minY), maxY),
  };
}

export function RoamingCapybara() {
  const [capyMode, setCapyMode] = useCapyMode();
  const [mounted, setMounted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Visual render state
  const [pos, setPos] = useState({ x: 32, y: 300 });
  const [facing, setFacing] = useState<"left" | "right">("right");
  const [behavior, setBehavior] = useState<MascotMood>("idle");
  const [quote, setQuote] = useState<string | null>(null);
  const [showHalo, setShowHalo] = useState(false);
  const [aiWorking, setAiWorking] = useState(false);
  const [aiLabel, setAiLabel] = useState<string | undefined>(undefined);

  // Mutable refs for 60fps rAF roaming & drag tracking
  const posRef = useRef({ x: 32, y: 300 });
  const targetRef = useRef<{ x: number; y: number } | null>(null);
  const nextRoamAtRef = useRef<number>(0);
  const nextQuoteAtRef = useRef<number>(0);
  const tempMoodUntilRef = useRef<number>(0);
  const caffeineUntilRef = useRef<number>(0);
  const lastQuoteRef = useRef<string>("");
  const quoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const haloTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Dragging refs
  const draggingRef = useRef(false);
  const dragMovedRef = useRef(false);
  const dragStartRef = useRef({ pointerX: 0, pointerY: 0, startX: 0, startY: 0 });
  const hoveredRef = useRef(false);

  const showBubble = useCallback((text: string, durationMs = 3800) => {
    lastQuoteRef.current = text;
    setQuote(text);
    if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
    quoteTimerRef.current = setTimeout(() => {
      setQuote(null);
    }, durationMs);
  }, []);

  // Initialize position near bottom-right on mount
  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMq = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onMq);

    const startX = Math.max(24, window.innerWidth - CAPY_W - 44);
    const startY = Math.max(84, window.innerHeight - CAPY_H - 36);
    posRef.current = { x: startX, y: startY };
    setPos({ x: startX, y: startY });
    setFacing("left");
    nextRoamAtRef.current = performance.now() + 2600;
    nextQuoteAtRef.current = performance.now() + 14000;

    const onResize = () => {
      const clamped = clampPos(
        posRef.current.x,
        posRef.current.y,
        window.innerWidth,
        window.innerHeight
      );
      posRef.current = clamped;
      setPos(clamped);
    };
    window.addEventListener("resize", onResize);

    return () => {
      mq.removeEventListener?.("change", onMq);
      window.removeEventListener("resize", onResize);
      if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
      if (haloTimerRef.current) clearTimeout(haloTimerRef.current);
    };
  }, []);

  // Subscribe to global AI working state
  useEffect(() => {
    return subscribeCapyAiActivity((activity) => {
      setAiWorking(activity.active);
      setAiLabel(activity.label);
      if (activity.active) {
        targetRef.current = null;
        if (activity.label) {
          setQuote(activity.label);
          if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
        }
      } else {
        setQuote(null);
      }
    });
  }, []);

  // Subscribe to external Capy commands (pet, treats, celebrate, summon)
  useEffect(() => {
    return subscribeCapyCommands((cmd) => {
      if (cmd.type === "summon") {
        setCapyMode("roam");
        tempMoodUntilRef.current = performance.now() + 2200;
        setBehavior("happy");
        showBubble(cmd.quote || "Capy is back on set!");
      } else if (cmd.type === "celebrate") {
        tempMoodUntilRef.current = performance.now() + 3000;
        setBehavior("happy");
        showBubble(cmd.quote || "Everything landed right in place!", 4200);
      } else if (cmd.type === "pet") {
        tempMoodUntilRef.current = performance.now() + 2200;
        setBehavior("happy");
        showBubble(cmd.quote || pickRandom(PET_QUOTES, lastQuoteRef.current));
      } else if (cmd.type === "yuzu") {
        tempMoodUntilRef.current = performance.now() + 3000;
        setBehavior("yuzu");
        showBubble(pickRandom(YUZU_QUOTES, lastQuoteRef.current));
      } else if (cmd.type === "coffee") {
        tempMoodUntilRef.current = performance.now() + 3000;
        caffeineUntilRef.current = performance.now() + 18000;
        setBehavior("coffee");
        showBubble(pickRandom(COFFEE_QUOTES, lastQuoteRef.current));
      }
    });
  }, [setCapyMode, showBubble]);

  // Autonomous full free-roam rAF engine
  useEffect(() => {
    if (!mounted || capyMode !== "roam" || reducedMotion) {
      targetRef.current = null;
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const pickWaypoint = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const activeEl = document.activeElement;
      const avoidRect =
        activeEl &&
        (activeEl.tagName === "TEXTAREA" || activeEl.tagName === "INPUT")
          ? activeEl.getBoundingClientRect()
          : null;

      for (let attempt = 0; attempt < 6; attempt++) {
        // Favor open scenic spots across full viewport (edges, corners, and mid-screen strolls)
        const x = 24 + Math.random() * Math.max(40, vw - CAPY_W - 48);
        const y = 84 + Math.random() * Math.max(40, vh - CAPY_H - 108);
        const dist = Math.hypot(x - posRef.current.x, y - posRef.current.y);
        if (dist < 110) continue;

        if (avoidRect) {
          const overlapsInput =
            x + CAPY_W > avoidRect.left - 16 &&
            x < avoidRect.right + 16 &&
            y + CAPY_H > avoidRect.top - 16 &&
            y < avoidRect.bottom + 16;
          if (overlapsInput) continue;
        }
        return clampPos(x, y, vw, vh);
      }
      return clampPos(
        24 + Math.random() * Math.max(40, vw - CAPY_W - 48),
        Math.max(84, vh - CAPY_H - 32),
        vw,
        vh
      );
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const isTempReaction = now < tempMoodUntilRef.current;

      if (!draggingRef.current && !aiWorking && !isTempReaction && !hoveredRef.current) {
        if (targetRef.current) {
          const dx = targetRef.current.x - posRef.current.x;
          const dy = targetRef.current.y - posRef.current.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 6) {
            posRef.current = { x: targetRef.current.x, y: targetRef.current.y };
            targetRef.current = null;
            setPos({ ...posRef.current });
            setBehavior("idle");
            nextRoamAtRef.current = now + 3800 + Math.random() * 4400;

            // Occasional cozy random quote when stopping
            if (now > nextQuoteAtRef.current && Math.random() < 0.48) {
              nextQuoteAtRef.current = now + 20000 + Math.random() * 14000;
              showBubble(pickRandom(ROAM_QUOTES, lastQuoteRef.current), 4200);
            }
          } else {
            const speed = now < caffeineUntilRef.current ? 118 : 64; // px/sec
            const step = Math.min(dist, speed * dt);
            const nx = posRef.current.x + (dx / dist) * step;
            const ny = posRef.current.y + (dy / dist) * step;
            posRef.current = { x: nx, y: ny };
            setPos({ x: nx, y: ny });
            if (Math.abs(dx) > 4) {
              setFacing(dx >= 0 ? "right" : "left");
            }
            setBehavior("walk");
          }
        } else if (now >= nextRoamAtRef.current) {
          targetRef.current = pickWaypoint();
        }
      } else if (!draggingRef.current && !aiWorking && !isTempReaction && hoveredRef.current) {
        // Pause politely when user hovers to pet or open action halo
        setBehavior("idle");
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mounted, capyMode, aiWorking, reducedMotion, showBubble]);

  // Pointer drag & click-to-pet handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    dragMovedRef.current = false;
    targetRef.current = null;
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: posRef.current.x,
      startY: posRef.current.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;

    if (!dragMovedRef.current && Math.hypot(dx, dy) > 6) {
      dragMovedRef.current = true;
      setBehavior("drag");
      setShowHalo(false);
    }

    if (dragMovedRef.current) {
      const next = clampPos(
        dragStartRef.current.startX + dx,
        dragStartRef.current.startY + dy,
        window.innerWidth,
        window.innerHeight
      );
      if (Math.abs(next.x - posRef.current.x) > 1.5) {
        setFacing(next.x >= posRef.current.x ? "right" : "left");
      }
      posRef.current = next;
      setPos(next);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (dragMovedRef.current) {
      // Dropped in a new spot
      dragMovedRef.current = false;
      nextRoamAtRef.current = performance.now() + 2600;
      setBehavior(capyMode === "sleep" ? "sleep" : "idle");
      showBubble("Ooh, nice new spot!", 2400);
    } else {
      // Clicked to pet!
      if (capyMode === "sleep") {
        setCapyMode("roam");
        tempMoodUntilRef.current = performance.now() + 2200;
        setBehavior("happy");
        showBubble("Yawn... I'm awake! Let's plan.");
      } else {
        tempMoodUntilRef.current = performance.now() + 2400;
        setBehavior("happy");
        showBubble(pickRandom(PET_QUOTES, lastQuoteRef.current));
      }
      setShowHalo(true);
      if (haloTimerRef.current) clearTimeout(haloTimerRef.current);
      haloTimerRef.current = setTimeout(() => {
        if (!hoveredRef.current) setShowHalo(false);
      }, 3600);
    }
  };

  const handleFeedYuzu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (capyMode === "sleep") setCapyMode("roam");
    targetRef.current = null;
    tempMoodUntilRef.current = performance.now() + 3200;
    setBehavior("yuzu");
    showBubble(pickRandom(YUZU_QUOTES, lastQuoteRef.current), 3600);
  };

  const handleGiveCoffee = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (capyMode === "sleep") setCapyMode("roam");
    targetRef.current = null;
    tempMoodUntilRef.current = performance.now() + 3200;
    caffeineUntilRef.current = performance.now() + 18000;
    setBehavior("coffee");
    showBubble(pickRandom(COFFEE_QUOTES, lastQuoteRef.current), 3800);
  };

  const handleToggleSleep = (e: React.MouseEvent) => {
    e.stopPropagation();
    targetRef.current = null;
    if (capyMode === "sleep") {
      setCapyMode("roam");
      tempMoodUntilRef.current = performance.now() + 1800;
      setBehavior("happy");
      showBubble("Refreshed from my nap!", 2800);
    } else {
      setCapyMode("sleep");
      setBehavior("sleep");
      showBubble("Curled up for a quick studio nap...", 2400);
    }
  };

  const handleHideCapy = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowHalo(false);
    setCapyMode("hidden");
  };

  if (!mounted || capyMode === "hidden") return null;

  const activeMood: MascotMood = draggingRef.current
    ? "drag"
    : aiWorking
      ? "working"
      : capyMode === "sleep"
        ? "sleep"
        : behavior;

  const displayQuote = aiWorking ? aiLabel || "Working on your shoot..." : quote;
  const nearTop = pos.y < 145;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-[45] overflow-hidden"
    >
      <div
        onMouseEnter={() => {
          hoveredRef.current = true;
          setShowHalo(true);
        }}
        onMouseLeave={() => {
          hoveredRef.current = false;
          setShowHalo(false);
        }}
        style={{
          transform: `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)`,
          width: CAPY_W,
          height: CAPY_H,
        }}
        className="pointer-events-auto absolute left-0 top-0 select-none will-change-transform"
      >
        {/* Cozy Speech Bubble */}
        <AnimatePresence>
          {displayQuote && (
            <motion.div
              key={displayQuote}
              initial={{ opacity: 0, y: nearTop ? -6 : 6, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: nearTop ? -4 : 4, scale: 0.94 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className={`pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)]/95 px-3 py-1.5 text-[11.5px] font-medium text-[var(--text-primary)] shadow-[0_10px_24px_rgba(0,0,0,0.12)] backdrop-blur-md ${
                nearTop ? "top-[calc(100%+8px)]" : "bottom-[calc(100%+36px)]"
              }`}
            >
              {displayQuote}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Interactive Action Halo (Feed Yuzu / Coffee / Sleep / Hide) */}
        <AnimatePresence>
          {showHalo && !draggingRef.current && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.92 }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className={`absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)]/95 p-1 shadow-[0_8px_22px_rgba(0,0,0,0.14)] backdrop-blur-md ${
                nearTop ? "top-[calc(100%+4px)]" : "bottom-[calc(100%+2px)]"
              }`}
            >
              <button
                type="button"
                onClick={handleFeedYuzu}
                title="Feed Capy a Yuzu"
                aria-label="Feed Capy a Yuzu"
                className="flex h-7 w-7 items-center justify-center rounded-full text-amber-500 transition-colors hover:bg-amber-500/15 active:scale-95"
              >
                <Citrus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleGiveCoffee}
                title="Offer Capy Coffee (walk boost!)"
                aria-label="Offer Capy Coffee"
                className="flex h-7 w-7 items-center justify-center rounded-full text-amber-700 dark:text-amber-300 transition-colors hover:bg-amber-700/15 active:scale-95"
              >
                <Coffee className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleToggleSleep}
                title={capyMode === "sleep" ? "Wake Capy up" : "Put Capy to sleep"}
                aria-label={capyMode === "sleep" ? "Wake Capy up" : "Put Capy to sleep"}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] active:scale-95"
              >
                {capyMode === "sleep" ? (
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleHideCapy}
                title="Hide Capy (summon anytime from sidebar)"
                aria-label="Hide Capy"
                className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] active:scale-95"
              >
                <EyeOff className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Interactive Capybara Hitbox (Click to Pet / Drag & Drop Anywhere) */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Capy studio companion — click to pet or drag to move"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              tempMoodUntilRef.current = performance.now() + 2400;
              setBehavior("happy");
              showBubble(pickRandom(PET_QUOTES, lastQuoteRef.current));
              setShowHalo((prev) => !prev);
            }
          }}
          className={`flex h-full w-full items-center justify-center touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-full ${
            draggingRef.current ? "cursor-grabbing" : "cursor-grab"
          }`}
        >
          <CuteAnimalArt
            mood={activeMood}
            facing={facing}
            className="h-[84px] w-[92px] drop-shadow-[0_6px_12px_rgba(68,45,30,0.18)]"
          />
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  X,
  Film,
  Camera,
} from "lucide-react";
import { Scene, Shot } from "@/lib/types";

interface Props {
  title: string;
  shots: Shot[];
  scenes: Scene[];
  onClose: () => void;
}

const SPEEDS = [0.5, 1, 1.5] as const;

function formatSec(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function AnimaticPlayerModal({ title, shots, scenes, onClose }: Props) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [shotElapsedMs, setShotElapsedMs] = useState(0);

  const lastTickRef = useRef<number | null>(null);

  const durations = useMemo(
    () => shots.map((s) => Math.max(1, Number(s.durationSec) || 3)),
    [shots]
  );

  const totalDurationSec = useMemo(
    () => durations.reduce((sum, d) => sum + d, 0),
    [durations]
  );

  const activeShot = shots[currentIndex];
  const activeScene = scenes.find((sc) => sc.id === activeShot?.sceneId);
  const activeShotDurationMs = (durations[currentIndex] || 3) * 1000;

  // Elapsed time before current shot
  const prefixSec = useMemo(() => {
    let acc = 0;
    for (let i = 0; i < currentIndex; i++) {
      acc += durations[i] || 3;
    }
    return acc;
  }, [currentIndex, durations]);

  const totalElapsedSec = prefixSec + shotElapsedMs / 1000;

  useEffect(() => {
    if (!isPlaying || shots.length === 0) {
      lastTickRef.current = null;
      return;
    }

    let rafId = 0;
    const step = (now: number) => {
      if (lastTickRef.current === null) {
        lastTickRef.current = now;
      }
      const dt = (now - lastTickRef.current) * speed;
      lastTickRef.current = now;

      setShotElapsedMs((prev) => {
        const next = prev + dt;
        if (next >= activeShotDurationMs) {
          if (currentIndex + 1 < shots.length) {
            setCurrentIndex((idx) => idx + 1);
            return 0;
          } else if (loop) {
            setCurrentIndex(0);
            return 0;
          } else {
            setIsPlaying(false);
            return activeShotDurationMs;
          }
        }
        return next;
      });

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastTickRef.current = null;
    };
  }, [isPlaying, speed, activeShotDurationMs, currentIndex, shots.length, loop]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === " ") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === "ArrowRight") {
        setCurrentIndex((i) => Math.min(shots.length - 1, i + 1));
        setShotElapsedMs(0);
      } else if (e.key === "ArrowLeft") {
        setCurrentIndex((i) => Math.max(0, i - 1));
        setShotElapsedMs(0);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, shots.length]);

  const jumpToShot = (idx: number) => {
    setCurrentIndex(idx);
    setShotElapsedMs(0);
  };

  if (shots.length === 0) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col bg-[#09090B]/95 text-[#F5F5F7] backdrop-blur-xl"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-8">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#60A5FA]">
            Storyboard Animatic
          </p>
          <h2 className="truncate text-[16px] font-semibold tracking-[-0.01em] sm:text-[18px]">
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-4">
          <span className="font-mono text-[13px] tabular-nums text-white/70">
            {formatSec(totalElapsedSec)} / {formatSec(totalDurationSec)}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close animatic player"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Main 16:9 Theater Viewport */}
      <div className="flex flex-1 flex-col items-center justify-center overflow-hidden p-4 sm:p-8">
        <div className="relative aspect-video w-full max-w-5xl overflow-hidden rounded-[22px] border border-white/12 bg-[#121216] shadow-2xl">
          {activeShot?.storyboardUrl ? (
            <img
              key={activeShot.id}
              src={activeShot.storyboardUrl}
              alt={`Shot ${activeShot.shotNumber}`}
              className="h-full w-full bg-[#FAFAF8] object-contain"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#16181E] via-[#101116] to-[#0B0B0E] p-8 text-center">
              <Film className="mb-4 h-9 w-9 text-white/25" />
              <p className="font-mono text-[13px] uppercase tracking-[0.16em] text-[#60A5FA]">
                Shot {activeShot.shotNumber} · {activeShot.shotSize} ·{" "}
                {activeShot.movement}
              </p>
              <p className="mt-3 max-w-2xl text-[20px] font-medium leading-snug text-white sm:text-[26px]">
                {activeShot.description || "Untitled Shot"}
              </p>
              <p className="mt-3 font-mono text-[12px] text-white/50">
                {activeShot.lens} · {activeShot.cameraSettings}
              </p>
            </div>
          )}

          {/* Measured Readability Scrim + Caption Bar */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-6 pb-5 pt-14">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[12px] tabular-nums text-white/75">
                  Shot {activeShot.shotNumber} ·{" "}
                  {activeScene?.title || "Scene"} · {activeShot.shotSize} ·{" "}
                  {activeShot.movement}
                </p>
                <p className="mt-1 text-[16px] font-medium leading-snug text-white sm:text-[18px]">
                  {activeShot.description || "Untitled Shot"}
                </p>
              </div>
              <div className="flex items-center gap-2 font-mono text-[12px] tabular-nums text-white/75">
                <Camera className="h-3.5 w-3.5" />
                <span>{activeShot.lens}</span>
                <span>·</span>
                <span>{durations[currentIndex]}s</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Segmented Shot Timeline & Transport Controls */}
      <div className="border-t border-white/10 px-5 pb-6 pt-4 sm:px-8">
        {/* Segmented Timeline */}
        <div className="mx-auto mb-4 flex max-w-5xl gap-1.5">
          {shots.map((shot, idx) => {
            const weight = durations[idx] || 3;
            const fillPct =
              idx < currentIndex
                ? 100
                : idx === currentIndex
                ? Math.min(100, (shotElapsedMs / activeShotDurationMs) * 100)
                : 0;
            return (
              <button
                key={shot.id}
                type="button"
                onClick={() => jumpToShot(idx)}
                style={{ flexGrow: weight }}
                title={`Shot ${shot.shotNumber} (${weight}s)`}
                className="group relative flex h-8 flex-col justify-center"
              >
                <span className="block h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <span
                    className="block h-full rounded-full bg-[#60A5FA]"
                    style={{ width: `${fillPct}%` }}
                  />
                </span>
                <span
                  className={`mt-1 block truncate font-mono text-[10px] tabular-nums ${
                    idx === currentIndex
                      ? "font-semibold text-white"
                      : "text-white/45 group-hover:text-white/80"
                  }`}
                >
                  {shot.shotNumber}
                </span>
              </button>
            );
          })}
        </div>

        {/* Transport Buttons */}
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="font-mono text-[12px] tabular-nums text-white/60">
            Frame {currentIndex + 1} of {shots.length}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => jumpToShot(Math.max(0, currentIndex - 1))}
              disabled={currentIndex === 0}
              aria-label="Previous shot"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-35"
            >
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  !isPlaying &&
                  currentIndex === shots.length - 1 &&
                  shotElapsedMs >= activeShotDurationMs
                ) {
                  setCurrentIndex(0);
                  setShotElapsedMs(0);
                }
                setIsPlaying((p) => !p);
              }}
              aria-label={isPlaying ? "Pause animatic" : "Play animatic"}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-lg transition-transform active:scale-95"
            >
              {isPlaying ? (
                <Pause className="h-5 w-5" />
              ) : (
                <Play className="ml-0.5 h-5 w-5" />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                jumpToShot(Math.min(shots.length - 1, currentIndex + 1))
              }
              disabled={currentIndex === shots.length - 1}
              aria-label="Next shot"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-35"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-full bg-white/10 p-1">
              {SPEEDS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-medium tabular-nums transition-colors ${
                    speed === sp
                      ? "bg-white text-black"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setLoop((l) => !l)}
              title="Toggle loop"
              aria-label="Toggle loop"
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                loop
                  ? "bg-[#2563EB]/30 text-[#60A5FA]"
                  : "bg-white/10 text-white/55 hover:text-white"
              }`}
            >
              <Repeat className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

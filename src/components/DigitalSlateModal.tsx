"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Plus,
  Minus,
  Volume2,
  VolumeX,
  Star,
  Check,
  Clapperboard,
} from "lucide-react";
import { Project, Scene, Shot, TakeLog } from "@/lib/types";
import { generateId } from "@/lib/db";

interface Props {
  project: Project;
  initialShot: Shot | null;
  readOnly: boolean;
  onLogTake: (shotId: string, take: TakeLog) => void;
  onClose: () => void;
}

function getTimecode24(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  const ff = String(Math.floor((d.getMilliseconds() / 1000) * 24)).padStart(
    2,
    "0"
  );
  return `${hh}:${mm}:${ss}:${ff}`;
}

function playClapSyncTone() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // 1kHz sync beep (60ms)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1000, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.5, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);

    // Short percussive transient click for crisp waveform alignment
    const bufferSize = Math.floor(ctx.sampleRate * 0.02);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.6, now);
    noise.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 200);
  } catch {
    // ignore audio restrictions
  }
}

export function DigitalSlateModal({
  project,
  initialShot,
  readOnly,
  onLogTake,
  onClose,
}: Props) {
  const [selectedShotId, setSelectedShotId] = useState<string>(
    initialShot?.id || project.shots[0]?.id || ""
  );
  const activeShot =
    project.shots.find((s) => s.id === selectedShotId) || null;
  const activeScene: Scene | undefined = project.scenes.find(
    (sc) => sc.id === activeShot?.sceneId
  );
  const sceneIdx = activeScene
    ? project.scenes.findIndex((sc) => sc.id === activeScene.id) + 1
    : 1;

  const [roll, setRoll] = useState("A001");
  const [takeNum, setTakeNum] = useState<number>(
    (activeShot?.takes?.length || 0) + 1
  );
  const [muted, setMuted] = useState(false);
  const [flashing, setFlashing] = useState(false);
  const [clappedToast, setClappedToast] = useState<string | null>(null);
  const [timecode, setTimecode] = useState(getTimecode24());
  const [takeNote, setTakeNote] = useState("");
  const [circleTake, setCircleTake] = useState(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync take counter when switching shots
  useEffect(() => {
    setTakeNum((activeShot?.takes?.length || 0) + 1);
  }, [activeShot?.id, activeShot?.takes?.length]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimecode(getTimecode24());
    }, 42);
    return () => {
      clearInterval(interval);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleClap = () => {
    if (!muted) {
      playClapSyncTone();
    }
    setFlashing(true);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => {
      setFlashing(false);
    }, 150);
  };

  const handleLogCurrentTake = () => {
    if (!activeShot || readOnly) return;
    const entry: TakeLog = {
      id: generateId("tk"),
      takeNumber: takeNum,
      isCircleTake: circleTake,
      rollClip: roll.trim() || "A001",
      notes: takeNote.trim(),
      timestamp: new Date().toISOString(),
    };
    onLogTake(activeShot.id, entry);
    setTakeNote("");
    setCircleTake(false);
    setClappedToast(`Logged Take ${takeNum}${circleTake ? " (Circle Take)" : ""}`);
    setTimeout(() => setClappedToast(null), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#08080A] text-white"
    >
      {/* Sync Flash Overlay */}
      <AnimatePresence>
        {flashing && (
          <motion.div
            initial={{ opacity: 0.95 }}
            animate={{ opacity: 0.95 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="pointer-events-none fixed inset-0 z-[70] bg-white"
          />
        )}
      </AnimatePresence>

      {/* Top Clapper Stick Stripes */}
      <div className="relative">
        <div
          className="h-9 w-full border-b-2 border-white/25 sm:h-11"
          style={{
            backgroundImage:
              "repeating-linear-gradient(-45deg, #F8FAFC 0px, #F8FAFC 26px, #0F172A 26px, #0F172A 52px)",
          }}
        />
        <div className="flex items-center justify-between border-b border-white/15 bg-[#101014] px-4 py-3 sm:px-8">
          <div className="flex items-center gap-3">
            <Clapperboard className="h-4 w-4 text-[#60A5FA]" />
            <span className="text-[13px] font-semibold tracking-wide text-white/90">
              {project.title}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {project.shots.length > 0 && (
              <select
                value={selectedShotId}
                onChange={(e) => setSelectedShotId(e.target.value)}
                aria-label="Select shot for slate"
                className="max-w-[170px] rounded-full bg-white/10 px-3 py-2 text-[12px] font-medium text-white focus:outline-none sm:max-w-[260px]"
              >
                {project.shots.map((sh) => (
                  <option key={sh.id} value={sh.id} className="bg-[#121216]">
                    Shot {sh.shotNumber} — {sh.description || "Untitled"}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute sync beep" : "Mute sync beep"}
              title={muted ? "MOS / Muted" : "1kHz Sync Beep On"}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              {muted ? (
                <VolumeX className="h-5 w-5 text-amber-400" />
              ) : (
                <Volume2 className="h-5 w-5" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close digital slate"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Slate Face */}
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-5 sm:px-8">
        {/* Live Timecode Readout */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[18px] border border-white/15 bg-[#121216] px-5 py-3.5">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/50">
              Timecode (24fps)
            </p>
            <p className="font-mono text-[28px] font-semibold tracking-wider tabular-nums text-[#60A5FA] sm:text-[40px]">
              {timecode}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/50">
              Date · Camera
            </p>
            <p className="font-mono text-[13px] tabular-nums text-white/90 sm:text-[15px]">
              {project.shootDate || new Date().toISOString().slice(0, 10)}
            </p>
            <p className="text-[12px] text-white/60">
              {activeShot?.cameraSettings || project.cameraProfile}
            </p>
          </div>
        </div>

        {/* Classic Slate Grid: Roll / Scene / Shot / Take */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-[18px] border border-white/15 bg-[#121216] p-4">
            <label className="block text-[10px] font-medium uppercase tracking-[0.16em] text-white/50">
              Roll / Card
            </label>
            <input
              type="text"
              value={roll}
              onChange={(e) => setRoll(e.target.value.toUpperCase())}
              className="mt-2 w-full bg-transparent font-mono text-[32px] font-semibold leading-none tabular-nums text-white focus:outline-none sm:text-[44px]"
            />
          </div>

          <div className="rounded-[18px] border border-white/15 bg-[#121216] p-4">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/50">
              Scene
            </p>
            <p className="mt-2 font-mono text-[32px] font-semibold leading-none tabular-nums text-white sm:text-[44px]">
              {String(sceneIdx).padStart(2, "0")}
            </p>
            <p className="mt-1 truncate text-[11px] text-white/55">
              {activeScene?.title || "Scene"}
            </p>
          </div>

          <div className="rounded-[18px] border border-white/15 bg-[#121216] p-4">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/50">
              Shot
            </p>
            <p className="mt-2 font-mono text-[32px] font-semibold leading-none tabular-nums text-white sm:text-[44px]">
              {activeShot?.shotNumber || "1A"}
            </p>
            <p className="mt-1 truncate text-[11px] text-white/55">
              {activeShot ? `${activeShot.lens} · ${activeShot.shotSize}` : ""}
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-[18px] border border-[#60A5FA]/40 bg-[#121216] p-4">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#60A5FA]">
              Take
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setTakeNum((t) => Math.max(1, t - 1))}
                aria-label="Decrease take"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono text-[36px] font-semibold leading-none tabular-nums text-white sm:text-[46px]">
                {takeNum}
              </span>
              <button
                type="button"
                onClick={() => setTakeNum((t) => t + 1)}
                aria-label="Increase take"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Shot Description Line */}
        {activeShot && (
          <p className="mt-3 truncate text-center text-[14px] text-white/70">
            {activeShot.description || "Untitled Shot"}
          </p>
        )}
      </div>

      {/* Bottom Action Bar: Clap Trigger + Log Take */}
      <div className="border-t border-white/15 bg-[#101014] px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={handleClap}
            className="flex h-14 flex-1 items-center justify-center gap-2.5 rounded-2xl bg-white text-[16px] font-semibold tracking-wide text-black transition-transform active:scale-[0.98]"
          >
            <Clapperboard className="h-5 w-5" />
            CLAP {muted ? "(FLASH ONLY)" : "(BEEP + FLASH)"}
          </button>

          {!readOnly && activeShot && (
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <input
                type="text"
                value={takeNote}
                onChange={(e) => setTakeNote(e.target.value)}
                placeholder="Take note (focus, audio, timing)..."
                className="h-12 min-w-[140px] flex-1 rounded-xl bg-white/10 px-3.5 text-[13px] text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-[#60A5FA]"
              />
              <button
                type="button"
                onClick={() => setCircleTake((v) => !v)}
                title="Mark as Circle Take (best take for editor)"
                className={`flex h-12 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium transition-colors ${
                  circleTake
                    ? "bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50"
                    : "bg-white/10 text-white/75 hover:text-white"
                }`}
              >
                <Star
                  className={`h-4 w-4 ${circleTake ? "fill-amber-300" : ""}`}
                />
                Circle
              </button>
              <button
                type="button"
                onClick={handleLogCurrentTake}
                className="flex h-12 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-[13px] font-semibold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
              >
                <Check className="h-4 w-4" />
                Log Take {takeNum}
              </button>
            </div>
          )}
        </div>

        {clappedToast && (
          <p className="mt-2 text-center text-[12px] font-medium text-emerald-400">
            {clappedToast}
          </p>
        )}
      </div>
    </motion.div>
  );
}

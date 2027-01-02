"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Camera,
  Film,
  Eye,
  Clapperboard,
  Star,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Download,
  X,
  ScrollText,
} from "lucide-react";
import { Project, Shot, TakeLog } from "@/lib/types";
import { generateId } from "@/lib/db";
import { DigitalSlateModal } from "./DigitalSlateModal";
import { TeleprompterModal } from "./TeleprompterModal";

interface Props {
  project: Project;
  readOnly: boolean;
  onChange: (updated: Project) => void;
}

interface FullscreenBoard {
  imageUrl: string;
  title: string;
  subtitle: string;
}

export function OnSetModeView({ project, readOnly, onChange }: Props) {
  const [onlyRemaining, setOnlyRemaining] = useState(false);
  const [selectedSceneId, setSelectedSceneId] = useState<string>("all");
  const [expandedTakesId, setExpandedTakesId] = useState<string | null>(null);
  const [slateShot, setSlateShot] = useState<Shot | null>(null);
  const [showSlate, setShowSlate] = useState(false);
  const [showTeleprompter, setShowTeleprompter] = useState(false);
  const [fullscreenBoard, setFullscreenBoard] =
    useState<FullscreenBoard | null>(null);

  // Quick take log form per expanded shot
  const [quickRoll, setQuickRoll] = useState("A001");
  const [quickNote, setQuickNote] = useState("");
  const [quickCircle, setQuickCircle] = useState(false);

  const filmedCount = project.shots.filter((s) => s.isFilmed).length;
  const totalCount = project.shots.length;
  const totalTakes = project.shots.reduce(
    (sum, s) => sum + (s.takes?.length || 0),
    0
  );
  const circleTakesCount = project.shots.reduce(
    (sum, s) => sum + (s.takes?.filter((t) => t.isCircleTake).length || 0),
    0
  );
  const progress =
    totalCount > 0 ? Math.round((filmedCount / totalCount) * 100) : 0;

  const filteredShots = project.shots.filter((shot) => {
    if (onlyRemaining && shot.isFilmed) return false;
    if (selectedSceneId !== "all" && shot.sceneId !== selectedSceneId)
      return false;
    return true;
  });

  const toggleFilmed = (shot: Shot) => {
    if (readOnly) return;
    onChange({
      ...project,
      shots: project.shots.map((s) =>
        s.id === shot.id ? { ...s, isFilmed: !s.isFilmed } : s
      ),
    });
  };

  const appendTakeToShot = (shotId: string, take: TakeLog) => {
    if (readOnly) return;
    onChange({
      ...project,
      shots: project.shots.map((s) =>
        s.id === shotId ? { ...s, takes: [...(s.takes || []), take] } : s
      ),
    });
  };

  const incrementRollClip = (raw: string): string => {
    const clean = raw.trim().toUpperCase();
    const match = clean.match(/^([A-Z]*)(\d+)$/);
    if (!match) return clean || "A001";
    const prefix = match[1] || "A";
    const numStr = match[2];
    const nextNum = String(Number(numStr) + 1).padStart(numStr.length, "0");
    return `${prefix}${nextNum}`;
  };

  const exportTakesCsv = () => {
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows: string[] = [
      [
        "Scene",
        "Shoot Day",
        "Shot",
        "Description",
        "Size",
        "Lens",
        "Take",
        "Circle Take",
        "Roll / Clip",
        "Notes",
        "Timestamp",
      ].join(","),
    ];

    for (const shot of project.shots) {
      const scene = project.scenes.find((s) => s.id === shot.sceneId);
      const takes = shot.takes || [];
      for (const tk of takes) {
        rows.push(
          [
            escapeCsv(scene?.title || "Scene"),
            String(scene?.shootDay || 1),
            escapeCsv(shot.shotNumber),
            escapeCsv(shot.description || ""),
            escapeCsv(shot.shotSize),
            escapeCsv(shot.lens),
            String(tk.takeNumber),
            tk.isCircleTake ? "CIRCLE" : "",
            escapeCsv(tk.rollClip),
            escapeCsv(tk.notes || ""),
            escapeCsv(tk.timestamp),
          ].join(",")
        );
      }
    }

    const blob = new Blob([rows.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (project.title || "shoot")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    a.href = url;
    a.download = `${slug || "shoot"}-takes-log.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleQuickLogTake = (e: React.FormEvent, shot: Shot) => {
    e.preventDefault();
    if (readOnly) return;
    const nextTakeNum = (shot.takes?.length || 0) + 1;
    const usedRoll = quickRoll.trim() || "A001";
    appendTakeToShot(shot.id, {
      id: generateId("tk"),
      takeNumber: nextTakeNum,
      isCircleTake: quickCircle,
      rollClip: usedRoll,
      notes: quickNote.trim(),
      timestamp: new Date().toISOString(),
    });
    setQuickRoll(incrementRollClip(usedRoll));
    setQuickNote("");
    setQuickCircle(false);
  };

  const toggleCircleTake = (shotId: string, takeId: string) => {
    if (readOnly) return;
    onChange({
      ...project,
      shots: project.shots.map((s) =>
        s.id === shotId
          ? {
              ...s,
              takes: (s.takes || []).map((t) =>
                t.id === takeId ? { ...t, isCircleTake: !t.isCircleTake } : t
              ),
            }
          : s
      ),
    });
  };

  const deleteTake = (shotId: string, takeId: string) => {
    if (readOnly) return;
    onChange({
      ...project,
      shots: project.shots.map((s) =>
        s.id === shotId
          ? {
              ...s,
              takes: (s.takes || []).filter((t) => t.id !== takeId),
            }
          : s
      ),
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Dark Matte Hero Status Capsule */}
      <section className="surface-card rounded-[28px] p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
              On-Set Mode · High Contrast
            </p>
            <h2 className="mt-1 font-mono text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums sm:text-[42px]">
              {filmedCount}
              <span className="text-[var(--text-secondary)]">/{totalCount}</span>{" "}
              <span className="font-sans text-[18px] font-normal text-[var(--text-secondary)]">
                shots captured
              </span>
            </h2>
            {totalTakes > 0 && (
              <p className="mt-2 font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                {totalTakes} {totalTakes === 1 ? "take" : "takes"} logged ·{" "}
                {circleTakesCount} circle{" "}
                {circleTakesCount === 1 ? "take" : "takes"}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSlateShot(filteredShots[0] || project.shots[0] || null);
                setShowSlate(true);
              }}
              className="flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 text-[13px] font-semibold text-black transition-transform active:scale-95 whitespace-nowrap"
            >
              <Clapperboard className="h-4 w-4" />
              Digital Slate
            </button>
            <button
              type="button"
              onClick={() => setShowTeleprompter(true)}
              title="Open fullscreen Teleprompter with auto-scroll & voice follow"
              className="flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-[13px] font-semibold text-white transition-transform hover:opacity-90 active:scale-95 whitespace-nowrap"
            >
              <ScrollText className="h-4 w-4" />
              Teleprompter
            </button>
            <button
              type="button"
              disabled={totalTakes === 0}
              onClick={exportTakesCsv}
              title={
                totalTakes === 0
                  ? "Log at least one take to export CSV"
                  : "Download Circle Takes & Roll/Clip CSV for DaVinci Resolve / Premiere"
              }
              className="flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-4 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] disabled:opacity-40 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              Export Takes CSV
            </button>
            <button
              type="button"
              onClick={() => setOnlyRemaining((v) => !v)}
              className={`flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-[13px] font-medium transition-colors whitespace-nowrap ${
                onlyRemaining
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Eye className="h-4 w-4" />
              {onlyRemaining ? "Remaining Only" : "Show All"}
            </button>
          </div>
        </div>

        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <motion.div
            className="h-full rounded-full bg-[var(--accent)]"
            initial={false}
            animate={{ width: `${progress}%` }}
            transition={{ type: "spring", stiffness: 280, damping: 28 }}
          />
        </div>

        {/* Scene Filter Controls */}
        <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedSceneId("all")}
            className={`min-h-[38px] shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
              selectedSceneId === "all"
                ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] ring-1 ring-[var(--accent-border)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            All Scenes
          </button>
          {project.scenes.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => setSelectedSceneId(sc.id)}
              className={`min-h-[38px] shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                selectedSceneId === sc.id
                  ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] ring-1 ring-[var(--accent-border)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {String(idx + 1).padStart(2, "0")} · {sc.title}
            </button>
          ))}
        </div>
      </section>

      {/* Large Tap-Friendly Shot Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        {filteredShots.length === 0 ? (
          <div className="surface-card rounded-[28px] px-6 py-14 text-center lg:col-span-2">
            <Film className="mx-auto mb-3 h-6 w-6 text-[var(--text-secondary)]" />
            <p className="text-[16px] font-medium">
              {onlyRemaining ? "All shots filmed. That's a wrap." : "No shots yet."}
            </p>
          </div>
        ) : (
          filteredShots.map((shot, idx) => {
            const scene = project.scenes.find((s) => s.id === shot.sceneId);
            const sceneRefs = project.references.filter(
              (r) => r.sceneId === shot.sceneId && r.imageUrl
            );
            const takes = shot.takes || [];
            const circleCount = takes.filter((t) => t.isCircleTake).length;
            const isTakesOpen = expandedTakesId === shot.id;

            return (
              <motion.div
                key={shot.id}
                layout
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: shot.isFilmed ? 0.65 : 1, y: 0, scale: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 360,
                  damping: 28,
                  delay: Math.min(idx * 0.04, 0.2),
                }}
                className="surface-card rounded-[26px] p-5 sm:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                      <span className="font-mono font-semibold tabular-nums text-[var(--accent)]">
                        Shot {shot.shotNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{scene?.title}</span>
                      <span aria-hidden="true">·</span>
                      <span>{shot.shotSize}</span>
                      <span aria-hidden="true">·</span>
                      <span>{shot.movement}</span>
                    </div>
                    <h3
                      className={`mt-2 text-[18px] font-medium leading-snug sm:text-[20px] ${
                        shot.isFilmed ? "line-through" : ""
                      }`}
                    >
                      {shot.description || "Untitled Shot"}
                    </h3>
                    <div className="mt-2.5 flex flex-wrap items-center gap-3 font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                      <span className="flex items-center gap-1.5">
                        <Camera className="h-3.5 w-3.5" />
                        {shot.lens} · {shot.cameraSettings}
                      </span>
                      <span>{shot.durationSec}s</span>
                    </div>
                    {scene?.continuityNotes && (
                      <p className="mt-2 text-[12px] text-amber-300/90">
                        Continuity: {scene.continuityNotes}
                      </p>
                    )}
                  </div>

                  {/* Big 48x48 On-Set Filmed Checkbox */}
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => toggleFilmed(shot)}
                    aria-label={
                      shot.isFilmed
                        ? `Mark shot ${shot.shotNumber} unfilmed`
                        : `Mark shot ${shot.shotNumber} filmed`
                    }
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition-all active:scale-90 ${
                      shot.isFilmed
                        ? "border-transparent bg-[var(--accent)] text-white"
                        : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-transparent hover:border-[var(--accent)]"
                    }`}
                  >
                    <Check className="h-6 w-6" />
                  </button>
                </div>

                {/* Storyboard & Scene References Strip (Tap to Fullscreen) */}
                {(shot.storyboardUrl || sceneRefs.length > 0) && (
                  <div className="mt-4 flex gap-3 overflow-x-auto pt-1">
                    {shot.storyboardUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setFullscreenBoard({
                            imageUrl: shot.storyboardUrl!,
                            title: `Shot ${shot.shotNumber} — ${
                              shot.description || "Storyboard"
                            }`,
                            subtitle: `${shot.shotSize} · ${shot.movement} · ${shot.lens} · ${shot.cameraSettings}`,
                          })
                        }
                        className="group relative h-24 w-40 shrink-0 overflow-hidden rounded-[14px] bg-[#FAFAF8] ring-1 ring-white/15"
                      >
                        <img
                          src={shot.storyboardUrl}
                          alt={`Storyboard ${shot.shotNumber}`}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white">
                          <Maximize2 className="h-3 w-3" />
                        </span>
                      </button>
                    )}
                    {sceneRefs.slice(0, 3).map((ref) => (
                      <button
                        key={ref.id}
                        type="button"
                        onClick={() =>
                          setFullscreenBoard({
                            imageUrl: ref.imageUrl,
                            title: ref.caption,
                            subtitle: `${ref.vibeTag} · ${scene?.title || "Reference"}`,
                          })
                        }
                        className="group relative h-24 w-36 shrink-0 overflow-hidden rounded-[14px] ring-1 ring-white/15"
                      >
                        <img
                          src={ref.imageUrl}
                          alt={ref.caption}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white">
                          <Maximize2 className="h-3 w-3" />
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* On-Set Shot Action Row: Slate & Take Logger */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t hairline-divider pt-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSlateShot(shot);
                      setShowSlate(true);
                    }}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                  >
                    <Clapperboard className="h-3.5 w-3.5" />
                    Slate Shot
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedTakesId(isTakesOpen ? null : shot.id)
                    }
                    className={`flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 font-mono text-[12px] tabular-nums transition-colors ${
                      isTakesOpen
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span>
                      Takes ({takes.length})
                      {circleCount > 0 && ` · ★ ${circleCount}`}
                    </span>
                    {isTakesOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* Expandable Take Logger Drawer */}
                <AnimatePresence initial={false}>
                  {isTakesOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-3 space-y-3 rounded-[18px] bg-[var(--bg-subtle)] p-4">
                        {!readOnly && (
                          <form
                            onSubmit={(e) => handleQuickLogTake(e, shot)}
                            className="flex flex-wrap items-center gap-2"
                          >
                            <input
                              type="text"
                              value={quickRoll}
                              onChange={(e) =>
                                setQuickRoll(e.target.value.toUpperCase())
                              }
                              placeholder="A001"
                              className="w-20 rounded-full bg-[var(--bg-surface-solid)] px-3 py-2 font-mono text-[12px] tabular-nums text-[var(--text-primary)] focus:outline-none"
                            />
                            <input
                              type="text"
                              value={quickNote}
                              onChange={(e) => setQuickNote(e.target.value)}
                              placeholder={`Take ${takes.length + 1} note (performance, focus, audio)...`}
                              className="min-w-[140px] flex-1 rounded-full bg-[var(--bg-surface-solid)] px-3.5 py-2 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setQuickCircle((v) => !v)}
                              title="Circle Take"
                              className={`flex h-9 items-center gap-1 rounded-full px-3 text-[12px] font-medium ${
                                quickCircle
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-[var(--bg-surface-solid)] text-[var(--text-secondary)]"
                              }`}
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${
                                  quickCircle ? "fill-amber-300" : ""
                                }`}
                              />
                              Circle
                            </button>
                            <button
                              type="submit"
                              className="flex h-9 items-center gap-1 rounded-full bg-[var(--accent)] px-3.5 text-[12px] font-medium text-white"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Log T{takes.length + 1}
                            </button>
                          </form>
                        )}

                        {takes.length === 0 ? (
                          <p className="text-[12px] text-[var(--text-secondary)]">
                            No takes logged yet. Use the form above or Digital Slate to log takes.
                          </p>
                        ) : (
                          <div className="divide-y hairline-divider">
                            {takes.map((tk) => (
                              <div
                                key={tk.id}
                                className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 text-[12px]"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <button
                                    type="button"
                                    disabled={readOnly}
                                    onClick={() =>
                                      toggleCircleTake(shot.id, tk.id)
                                    }
                                    title="Toggle Circle Take"
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                                      tk.isCircleTake
                                        ? "bg-amber-500/20 text-amber-300"
                                        : "text-[var(--text-secondary)] hover:text-white"
                                    }`}
                                  >
                                    <Star
                                      className={`h-3.5 w-3.5 ${
                                        tk.isCircleTake ? "fill-amber-300" : ""
                                      }`}
                                    />
                                  </button>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2 font-mono tabular-nums">
                                      <span className="font-semibold text-[var(--text-primary)]">
                                        Take {tk.takeNumber}
                                      </span>
                                      <span className="text-[var(--text-secondary)]">
                                        {tk.rollClip}
                                      </span>
                                      {tk.isCircleTake && (
                                        <span className="font-sans text-[11px] font-medium text-amber-300">
                                          Circle Take
                                        </span>
                                      )}
                                    </div>
                                    {tk.notes && (
                                      <p className="truncate text-[var(--text-secondary)]">
                                        {tk.notes}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {!readOnly && (
                                  <button
                                    type="button"
                                    onClick={() => deleteTake(shot.id, tk.id)}
                                    aria-label="Delete take"
                                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:text-red-400"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Full-Screen Storyboard / Reference Viewer */}
      <AnimatePresence>
        {fullscreenBoard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setFullscreenBoard(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-5xl overflow-hidden rounded-[22px] border border-white/15 bg-black shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setFullscreenBoard(null)}
                aria-label="Close fullscreen board"
                className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-md hover:bg-black"
              >
                <X className="h-5 w-5" />
              </button>
              <img
                src={fullscreenBoard.imageUrl}
                alt={fullscreenBoard.title}
                referrerPolicy="no-referrer"
                className="max-h-[82vh] w-full bg-[#FAFAF8] object-contain"
              />
              <div className="bg-gradient-to-t from-black via-black/90 to-transparent px-6 py-4 text-white">
                <p className="text-[16px] font-semibold">
                  {fullscreenBoard.title}
                </p>
                <p className="mt-0.5 font-mono text-[12px] text-white/70">
                  {fullscreenBoard.subtitle}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Digital Slate Modal */}
      <AnimatePresence>
        {showSlate && (
          <DigitalSlateModal
            project={project}
            initialShot={slateShot}
            readOnly={readOnly}
            onLogTake={appendTakeToShot}
            onClose={() => setShowSlate(false)}
          />
        )}
      </AnimatePresence>

      {/* Fullscreen Teleprompter Modal */}
      <AnimatePresence>
        {showTeleprompter && (
          <TeleprompterModal
            project={project}
            initialSource={selectedSceneId !== "all" ? selectedSceneId : "full"}
            onClose={() => setShowTeleprompter(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus,
  Trash2,
  MapPin,
  Clock,
  FileText,
  Columns2,
  BookOpen,
  Layers,
  Wand2,
  Sparkles,
  Split,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Check,
  X,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  CameraMovement,
  Project,
  Scene,
  Shot,
  ShotSize,
  TimeOfDay,
} from "@/lib/types";
import { generateId } from "@/lib/db";
import { parseScriptHeadingsOffline } from "@/lib/scriptParser";

const TIMES_OF_DAY: TimeOfDay[] = ["Day", "Golden Hour", "Night", "Indoor"];
const SPRING = { type: "spring" as const, stiffness: 380, damping: 32 };

type ScriptLayoutMode = "split" | "full" | "scenes";

interface ProposedScene {
  title: string;
  location: string;
  timeOfDay: TimeOfDay;
  scriptText: string;
  notes: string;
  selected: boolean;
}

interface ProposedShot {
  sceneIndex: number;
  description: string;
  shotSize: ShotSize;
  movement: CameraMovement;
  lens: string;
  cameraSettings: string;
  durationSec: number;
  selected: boolean;
}

interface BreakdownPreview {
  source: "ai" | "offline";
  scenes: ProposedScene[];
  shots: ProposedShot[];
}

interface Props {
  project: Project;
  readOnly: boolean;
  onChange: (updated: Project) => void;
}

export function ScriptView({ project, readOnly, onChange }: Props) {
  const [layoutMode, setLayoutMode] = useState<ScriptLayoutMode>("split");
  const [selectedSceneId, setSelectedSceneId] = useState<string>(
    project.scenes[0]?.id || ""
  );
  const [draggedSceneId, setDraggedSceneId] = useState<string | null>(null);
  const [dragOverSceneId, setDragOverSceneId] = useState<string | null>(null);

  // AI Breakdown & Local Split Preview state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [preview, setPreview] = useState<BreakdownPreview | null>(null);

  // Local fast-typing buffer for Full Script so typing is 0ms lag
  const [draftFullScript, setDraftFullScript] = useState<string>(
    project.fullScript || ""
  );
  const fullScriptFocusedRef = useRef(false);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!fullScriptFocusedRef.current) {
      setDraftFullScript(project.fullScript || "");
    }
  }, [project.fullScript]);

  useEffect(() => {
    return () => {
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    };
  }, []);

  const handleFullScriptInput = (val: string) => {
    if (readOnly) return;
    setDraftFullScript(val);
    if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    flushTimerRef.current = setTimeout(() => {
      onChange({ ...project, fullScript: val });
    }, 350);
  };

  const handleFullScriptBlur = () => {
    fullScriptFocusedRef.current = false;
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (draftFullScript !== (project.fullScript || "")) {
      onChange({ ...project, fullScript: draftFullScript });
    }
  };

  const activeScene =
    project.scenes.find((s) => s.id === selectedSceneId) || project.scenes[0];

  const activeSceneIndex = project.scenes.findIndex(
    (s) => s.id === activeScene?.id
  );

  const wordStats = useMemo(() => {
    const text = (draftFullScript || "").trim();
    const words = text ? text.split(/\s+/).length : 0;
    const estSec = Math.round((words / 140) * 60);
    return { words, estSec };
  }, [draftFullScript]);

  const updateProjectMeta = (patch: Partial<Project>) => {
    if (readOnly) return;
    onChange({ ...project, ...patch });
  };

  const updateScene = (sceneId: string, patch: Partial<Scene>) => {
    if (readOnly) return;
    onChange({
      ...project,
      scenes: project.scenes.map((s) =>
        s.id === sceneId ? { ...s, ...patch } : s
      ),
    });
  };

  const addScene = () => {
    if (readOnly) return;
    const nextNum = project.scenes.length + 1;
    const newScene: Scene = {
      id: generateId("scn"),
      orderIndex: project.scenes.length,
      title: `Scene ${nextNum}`,
      location: "",
      timeOfDay: "Day",
      scriptText: "",
      notes: "",
    };
    onChange({
      ...project,
      scenes: [...project.scenes, newScene],
    });
    setSelectedSceneId(newScene.id);
  };

  const deleteScene = (sceneId: string) => {
    if (readOnly || project.scenes.length <= 1) return;
    const remaining = project.scenes
      .filter((s) => s.id !== sceneId)
      .map((s, idx) => ({ ...s, orderIndex: idx }));
    onChange({
      ...project,
      scenes: remaining,
      shots: project.shots.filter((sh) => sh.sceneId !== sceneId),
    });
    if (selectedSceneId === sceneId && remaining[0]) {
      setSelectedSceneId(remaining[0].id);
    }
  };

  const reorderScenes = (fromIdx: number, toIdx: number) => {
    if (
      readOnly ||
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= project.scenes.length ||
      toIdx >= project.scenes.length
    ) {
      return;
    }
    const next = [...project.scenes];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    const reindexed = next.map((sc, idx) => ({ ...sc, orderIndex: idx }));
    onChange({ ...project, scenes: reindexed });
  };

  const syncScenesIntoFullScript = () => {
    if (readOnly) return;
    const compiled = project.scenes
      .map((sc, idx) => {
        const header = `[SCENE ${idx + 1} — ${(sc.location || "LOCATION").toUpperCase()} — ${sc.timeOfDay.toUpperCase()}]`;
        const body = sc.scriptText.trim() || "(Scene action / dialogue)";
        return `${header}\n${sc.title}\n\n${body}`;
      })
      .join("\n\n---\n\n");
    setDraftFullScript(compiled);
    updateProjectMeta({ fullScript: compiled });
  };

  const handleOfflineHeadingSplit = () => {
    if (readOnly) return;
    setAiError(null);
    const parsed = parseScriptHeadingsOffline(draftFullScript);
    if (parsed.length === 0) {
      setAiError("Write or paste your script first to split into scenes.");
      return;
    }
    setPreview({
      source: "offline",
      scenes: parsed.map((sc) => ({
        title: sc.title,
        location: sc.location,
        timeOfDay: sc.timeOfDay,
        scriptText: sc.scriptText,
        notes: sc.notes,
        selected: true,
      })),
      shots: [],
    });
  };

  const handleAiBreakdown = async () => {
    if (readOnly) return;
    const scriptText = draftFullScript.trim();
    if (!scriptText) {
      setAiError("Write or paste a script in Full Script before running AI Breakdown.");
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/breakdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          script: scriptText,
          cameraProfile: project.cameraProfile,
          title: project.title,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        scenes?: Omit<ProposedScene, "selected">[];
        shots?: Omit<ProposedShot, "selected">[];
      };
      if (!res.ok) {
        throw new Error(data.error || "AI breakdown failed.");
      }
      if (!data.scenes || data.scenes.length === 0) {
        throw new Error("AI did not find any scenes in this script.");
      }
      setPreview({
        source: "ai",
        scenes: data.scenes.map((sc) => ({ ...sc, selected: true })),
        shots: (data.shots || []).map((sh) => ({ ...sh, selected: true })),
      });
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : "Could not reach AI breakdown service. You can still use Split Headings offline."
      );
    } finally {
      setAiLoading(false);
    }
  };

  const applyBreakdown = (mode: "append" | "replace") => {
    if (!preview || readOnly) return;
    const selectedSceneEntries = preview.scenes
      .map((sc, originalIdx) => ({ sc, originalIdx }))
      .filter((entry) => entry.sc.selected);

    if (selectedSceneEntries.length === 0) {
      setPreview(null);
      return;
    }

    const baseScenes = mode === "replace" ? [] : [...project.scenes];
    const baseShots = mode === "replace" ? [] : [...project.shots];

    const sceneIdByOriginalIdx = new Map<number, { id: string; num: number }>();
    const createdScenes: Scene[] = selectedSceneEntries.map(
      ({ sc, originalIdx }, idx) => {
        const id = generateId("scn");
        const sceneNum = baseScenes.length + idx + 1;
        sceneIdByOriginalIdx.set(originalIdx, { id, num: sceneNum });
        return {
          id,
          orderIndex: baseScenes.length + idx,
          title: sc.title,
          location: sc.location,
          timeOfDay: sc.timeOfDay,
          scriptText: sc.scriptText,
          notes: sc.notes,
        };
      }
    );

    const shotCountByScene = new Map<string, number>();
    const createdShots: Shot[] = [];

    preview.shots.forEach((sh) => {
      if (!sh.selected) return;
      const mapped = sceneIdByOriginalIdx.get(sh.sceneIndex);
      if (!mapped) return;
      const count = shotCountByScene.get(mapped.id) || 0;
      shotCountByScene.set(mapped.id, count + 1);
      const letter = String.fromCharCode(65 + (count % 26));
      createdShots.push({
        id: generateId("sht"),
        sceneId: mapped.id,
        orderIndex: baseShots.length + createdShots.length,
        shotNumber: `${mapped.num}${letter}`,
        description: sh.description,
        shotSize: sh.shotSize,
        movement: sh.movement,
        lens: sh.lens,
        cameraSettings: sh.cameraSettings || project.cameraProfile,
        durationSec: sh.durationSec || 4,
        storyboardUrl: null,
        isFilmed: false,
        takes: [],
      });
    });

    const nextScenes = [...baseScenes, ...createdScenes];
    const nextShots = [...baseShots, ...createdShots];

    onChange({
      ...project,
      fullScript: draftFullScript,
      scenes: nextScenes,
      shots: nextShots,
    });
    if (createdScenes[0]) {
      setSelectedSceneId(createdScenes[0].id);
    }
    setPreview(null);
  };

  return (
    <div className="space-y-6">
      {/* Top Bar: Project Meta + View Switcher */}
      <section className="surface-card rounded-[24px] p-5 sm:p-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="grid flex-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Logline
              </label>
              <input
                type="text"
                disabled={readOnly}
                value={project.logline}
                onChange={(e) => updateProjectMeta({ logline: e.target.value })}
                placeholder="One-line summary of the film..."
                className="w-full bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Camera Profile
              </label>
              <input
                type="text"
                disabled={readOnly}
                value={project.cameraProfile}
                onChange={(e) =>
                  updateProjectMeta({ cameraProfile: e.target.value })
                }
                placeholder="4K 24p · Cine2"
                className="w-full bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Shoot Date
              </label>
              <input
                type="date"
                disabled={readOnly}
                value={project.shootDate}
                onChange={(e) => updateProjectMeta({ shootDate: e.target.value })}
                className="w-full bg-transparent text-[14px] text-[var(--text-primary)] focus:outline-none"
              />
            </div>
          </div>

          {/* Script Flow Mode Switcher */}
          <div className="inline-flex shrink-0 self-start rounded-full bg-[var(--bg-subtle)] p-1 xl:self-center">
            {(
              [
                {
                  id: "full",
                  label: "Full Script",
                  icon: <BookOpen className="h-3.5 w-3.5" />,
                },
                {
                  id: "split",
                  label: "Split",
                  icon: <Columns2 className="h-3.5 w-3.5" />,
                },
                {
                  id: "scenes",
                  label: "Scenes",
                  icon: <Layers className="h-3.5 w-3.5" />,
                },
              ] as const
            ).map((m) => {
              const active = layoutMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLayoutMode(m.id)}
                  className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                    active
                      ? "text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="script-layout-pill"
                      transition={SPRING}
                      className="absolute inset-0 rounded-full bg-[var(--bg-surface-solid)] shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5 whitespace-nowrap">
                    {m.icon}
                    {m.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Inline AI / Parse Error Notice */}
      {aiError && (
        <div className="surface-card flex items-start justify-between gap-3 rounded-[20px] border-red-500/30 px-4 py-3 text-[13px] text-red-600 dark:text-red-400">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{aiError}</span>
          </div>
          <button
            type="button"
            onClick={() => setAiError(null)}
            aria-label="Dismiss error"
            className="rounded-full p-1 hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Content Area: Full Script + Scene Breakdown */}
      <div
        className={`grid gap-6 ${
          layoutMode === "split" ? "xl:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {/* FULL SCRIPT PANEL */}
        {(layoutMode === "full" || layoutMode === "split") && (
          <section className="surface-card flex flex-col rounded-[28px] p-6 sm:p-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent)]">
                  Master Document
                </p>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
                  <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
                    Full Script
                  </h2>
                  <span className="font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                    {wordStats.words} words · ~{wordStats.estSec}s VO
                  </span>
                </div>
              </div>

              {!readOnly && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleAiBreakdown}
                    title="Use AI to break Full Script into Scenes and suggested Shots"
                    className="flex items-center gap-1.5 rounded-full bg-[var(--anchor-bg)] px-3.5 py-1.5 text-[12px] font-medium text-[var(--anchor-text)] transition-opacity hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                  >
                    {aiLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {aiLoading ? "Analyzing..." : "AI Breakdown"}
                  </button>
                  <button
                    type="button"
                    onClick={handleOfflineHeadingSplit}
                    title="Offline: split script into scenes by [SCENE] or INT./EXT. headings"
                    className="flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] whitespace-nowrap"
                  >
                    <Split className="h-3.5 w-3.5" />
                    Split Headings
                  </button>
                  <button
                    type="button"
                    onClick={syncScenesIntoFullScript}
                    title="Compile all scenes into Full Script"
                    className="flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1.5 text-[12px] font-medium text-[var(--accent)] transition-opacity hover:opacity-85 whitespace-nowrap"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Compile
                  </button>
                </div>
              )}
            </div>

            <textarea
              disabled={readOnly}
              rows={layoutMode === "full" ? 20 : 18}
              value={draftFullScript}
              onFocus={() => {
                fullScriptFocusedRef.current = true;
              }}
              onBlur={handleFullScriptBlur}
              onChange={(e) => handleFullScriptInput(e.target.value)}
              placeholder="Write your full story, treatment, voiceover, or screenplay here first — then click AI Breakdown or Split Headings..."
              className="w-full flex-1 resize-y rounded-[20px] bg-[var(--bg-subtle)] p-5 font-mono text-[14px] leading-[1.75] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
            />
          </section>
        )}

        {/* SCENES BREAKDOWN PANEL */}
        {(layoutMode === "scenes" || layoutMode === "split") && (
          <div
            className={`grid gap-5 ${
              layoutMode === "scenes"
                ? "lg:grid-cols-[280px_1fr]"
                : "grid-cols-1"
            }`}
          >
            {/* Scene Selector Strip / Rail with Drag Reordering */}
            <aside className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  Scene Breakdown ({project.scenes.length})
                </span>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={addScene}
                    className="flex h-7 items-center gap-1 rounded-full bg-[var(--accent-soft)] px-3 text-[12px] font-medium text-[var(--accent)] transition-opacity hover:opacity-85"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Scene
                  </button>
                )}
              </div>

              <div
                className={`flex gap-2 overflow-x-auto pb-1 ${
                  layoutMode === "scenes"
                    ? "lg:flex-col lg:overflow-visible lg:pb-0"
                    : ""
                }`}
              >
                {project.scenes.map((scene, idx) => {
                  const isSelected = activeScene?.id === scene.id;
                  const isDragTarget =
                    dragOverSceneId === scene.id && draggedSceneId !== scene.id;
                  const shotCount = project.shots.filter(
                    (sh) => sh.sceneId === scene.id
                  ).length;
                  return (
                    <div
                      key={scene.id}
                      draggable={!readOnly}
                      onDragStart={() => setDraggedSceneId(scene.id)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (draggedSceneId && draggedSceneId !== scene.id) {
                          setDragOverSceneId(scene.id);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverSceneId === scene.id) {
                          setDragOverSceneId(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (draggedSceneId) {
                          const fromIdx = project.scenes.findIndex(
                            (s) => s.id === draggedSceneId
                          );
                          reorderScenes(fromIdx, idx);
                        }
                        setDraggedSceneId(null);
                        setDragOverSceneId(null);
                      }}
                      onDragEnd={() => {
                        setDraggedSceneId(null);
                        setDragOverSceneId(null);
                      }}
                      className={`relative flex shrink-0 items-center gap-1.5 rounded-[20px] px-3 py-2.5 text-left transition-all ${
                        layoutMode === "scenes" ? "lg:w-full" : "min-w-[185px]"
                      } ${
                        isSelected
                          ? "surface-card text-[var(--text-primary)] ring-1 ring-[var(--accent-border)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      } ${
                        isDragTarget
                          ? "ring-2 ring-[var(--accent)]"
                          : ""
                      } ${
                        draggedSceneId === scene.id ? "opacity-50" : ""
                      }`}
                    >
                      {!readOnly && (
                        <span
                          title="Drag to reorder scene"
                          className="cursor-grab text-[var(--text-secondary)] opacity-45 hover:opacity-100 active:cursor-grabbing"
                        >
                          <GripVertical className="h-3.5 w-3.5" />
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedSceneId(scene.id)}
                        className="flex min-w-0 flex-1 flex-col items-start text-left"
                      >
                        <span className="font-mono text-[11px] font-medium tabular-nums opacity-65">
                          {String(idx + 1).padStart(2, "0")} · {scene.timeOfDay}
                        </span>
                        <span className="mt-0.5 line-clamp-1 text-[14px] font-medium">
                          {scene.title || "Untitled Scene"}
                        </span>
                        <span className="mt-0.5 text-[12px] opacity-65">
                          {shotCount} {shotCount === 1 ? "shot" : "shots"}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Active Scene Editor Card */}
            {activeScene && (
              <section className="surface-card rounded-[28px] p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                      Scene Editor · Scene {activeSceneIndex + 1} of{" "}
                      {project.scenes.length}
                    </p>
                    <input
                      type="text"
                      disabled={readOnly}
                      value={activeScene.title}
                      onChange={(e) =>
                        updateScene(activeScene.id, { title: e.target.value })
                      }
                      placeholder="Scene Title"
                      className="mt-1 w-full bg-transparent text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none sm:text-[24px]"
                    />
                  </div>
                  {!readOnly && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={activeSceneIndex <= 0}
                        onClick={() =>
                          reorderScenes(activeSceneIndex, activeSceneIndex - 1)
                        }
                        title="Move scene earlier"
                        aria-label="Move scene earlier"
                        className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={activeSceneIndex >= project.scenes.length - 1}
                        onClick={() =>
                          reorderScenes(activeSceneIndex, activeSceneIndex + 1)
                        }
                        title="Move scene later"
                        aria-label="Move scene later"
                        className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      {project.scenes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteScene(activeScene.id)}
                          aria-label="Delete scene"
                          className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Metadata Controls Row */}
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-2 rounded-full bg-[var(--bg-subtle)] px-3.5 py-2">
                    <MapPin className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    <input
                      type="text"
                      disabled={readOnly}
                      value={activeScene.location}
                      onChange={(e) =>
                        updateScene(activeScene.id, {
                          location: e.target.value,
                        })
                      }
                      placeholder="Location"
                      className="w-36 bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none sm:w-44"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1 rounded-full bg-[var(--bg-subtle)] p-1">
                    <Clock className="ml-2 mr-1 h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    {TIMES_OF_DAY.map((tod) => {
                      const active = activeScene.timeOfDay === tod;
                      return (
                        <button
                          key={tod}
                          type="button"
                          disabled={readOnly}
                          onClick={() =>
                            updateScene(activeScene.id, { timeOfDay: tod })
                          }
                          className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                            active
                              ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {tod}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="my-5 border-t hairline-divider" />

                {/* Scene Script Beat */}
                <div>
                  <label className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                    <FileText className="h-3.5 w-3.5" />
                    Scene Beats, Voiceover & Dialogue
                  </label>
                  <textarea
                    disabled={readOnly}
                    rows={7}
                    value={activeScene.scriptText}
                    onChange={(e) =>
                      updateScene(activeScene.id, {
                        scriptText: e.target.value,
                      })
                    }
                    placeholder="Dialogue, voiceover lines, or action for this scene..."
                    className="w-full resize-y rounded-[18px] bg-[var(--bg-subtle)] p-4 text-[14px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                  />
                </div>

                {/* Director & Lighting Notes */}
                <div className="mt-4">
                  <label className="mb-2 block text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                    Director & Lighting Notes
                  </label>
                  <textarea
                    disabled={readOnly}
                    rows={3}
                    value={activeScene.notes}
                    onChange={(e) =>
                      updateScene(activeScene.id, { notes: e.target.value })
                    }
                    placeholder="Lens notes, natural light timing, sound cues..."
                    className="w-full resize-none rounded-[18px] bg-[var(--bg-subtle)] p-4 text-[14px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                  />
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Review & Apply Breakdown Modal */}
      <AnimatePresence>
        {preview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreview(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={SPRING}
              onClick={(e) => e.stopPropagation()}
              className="glass-modal flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-[28px]"
            >
              <div className="flex items-center justify-between border-b hairline-divider px-6 py-4">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent)]">
                    {preview.source === "ai"
                      ? "AI Script Breakdown"
                      : "Offline Heading Split"}
                  </p>
                  <h3 className="text-[18px] font-semibold tracking-[-0.02em]">
                    Review {preview.scenes.filter((s) => s.selected).length} scenes
                    {preview.shots.length > 0 &&
                      ` & ${preview.shots.filter((s) => s.selected).length} shots`}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-6">
                {preview.scenes.map((sc, scIdx) => {
                  const sceneShots = preview.shots
                    .map((sh, shIdx) => ({ sh, shIdx }))
                    .filter((item) => item.sh.sceneIndex === scIdx);
                  return (
                    <div
                      key={scIdx}
                      className={`rounded-[20px] border hairline-divider p-4 transition-opacity ${
                        sc.selected ? "bg-[var(--bg-subtle)]" : "opacity-50"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setPreview((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    scenes: prev.scenes.map((item, i) =>
                                      i === scIdx
                                        ? { ...item, selected: !item.selected }
                                        : item
                                    ),
                                  }
                                : null
                            )
                          }
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            sc.selected
                              ? "border-transparent bg-[var(--accent)] text-white"
                              : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                          }`}
                        >
                          {sc.selected && <Check className="h-3.5 w-3.5" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="text-[15px] font-semibold">
                              {sc.title}
                            </span>
                            <span className="text-[12px] text-[var(--text-secondary)]">
                              {sc.location || "No location"} · {sc.timeOfDay}
                            </span>
                          </div>
                          {sc.scriptText && (
                            <p className="mt-1 line-clamp-2 text-[13px] text-[var(--text-secondary)]">
                              {sc.scriptText}
                            </p>
                          )}
                          {sc.notes && (
                            <p className="mt-1 text-[12px] text-[var(--accent)]">
                              Note: {sc.notes}
                            </p>
                          )}

                          {sceneShots.length > 0 && (
                            <div className="mt-3 space-y-1.5 border-t hairline-divider pt-3">
                              {sceneShots.map(({ sh, shIdx }) => (
                                <button
                                  key={shIdx}
                                  type="button"
                                  onClick={() =>
                                    setPreview((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            shots: prev.shots.map((item, i) =>
                                              i === shIdx
                                                ? {
                                                    ...item,
                                                    selected: !item.selected,
                                                  }
                                                : item
                                            ),
                                          }
                                        : null
                                    )
                                  }
                                  className={`flex w-full items-start gap-2.5 rounded-[12px] px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-[var(--bg-surface)] ${
                                    sh.selected ? "" : "opacity-45 line-through"
                                  }`}
                                >
                                  <span
                                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                      sh.selected
                                        ? "border-transparent bg-[var(--accent)] text-white"
                                        : "border-[var(--border-hairline)]"
                                    }`}
                                  >
                                    {sh.selected && (
                                      <Check className="h-2.5 w-2.5" />
                                    )}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="font-medium text-[var(--text-primary)]">
                                      {sh.description}
                                    </p>
                                    <p className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                                      {sh.shotSize} · {sh.movement} · {sh.lens} ·{" "}
                                      {sh.durationSec}s
                                    </p>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t hairline-divider px-6 py-4">
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="rounded-full px-4 py-2 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  Cancel
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => applyBreakdown("append")}
                    className="rounded-full bg-[var(--accent-soft)] px-4 py-2 text-[13px] font-medium text-[var(--accent)] hover:opacity-85"
                  >
                    Append to Shoot
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBreakdown("replace")}
                    className="rounded-full bg-[var(--anchor-bg)] px-5 py-2 text-[13px] font-medium text-[var(--anchor-text)] hover:opacity-90"
                  >
                    Replace Existing
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus,
  Check,
  PenTool,
  Trash2,
  Camera,
  Clock,
  Play,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Copy,
  Hash,
  Sparkles,
  Loader2,
  AlertCircle,
  MessageSquare,
  Send,
  X,
} from "lucide-react";
import {
  CameraMovement,
  Project,
  Scene,
  Shot,
  ShotComment,
  ShotSize,
} from "@/lib/types";
import { generateId } from "@/lib/db";
import { loadFriendProfile } from "@/lib/profile";
import { StoryboardCanvas } from "./StoryboardCanvas";
import { AnimaticPlayerModal } from "./AnimaticPlayerModal";

const SHOT_SIZES: ShotSize[] = [
  "Wide",
  "Medium",
  "Close-Up",
  "Detail",
  "POV",
  "Over-Shoulder",
];

const MOVEMENTS: CameraMovement[] = [
  "Static",
  "Tripod",
  "Pan / Tilt",
  "Handheld + Gyroflow",
  "Gimbal Push",
  "Tracking",
];

interface SuggestedShot {
  description: string;
  shotSize: ShotSize;
  movement: CameraMovement;
  lens: string;
  cameraSettings: string;
  durationSec: number;
}

interface Props {
  project: Project;
  readOnly: boolean;
  onChange: (updated: Project) => void;
}

export function ShotListView({ project, readOnly, onChange }: Props) {
  const [sceneFilter, setSceneFilter] = useState<string>("all");
  const [editingStoryboardShot, setEditingStoryboardShot] =
    useState<Shot | null>(null);
  const [showAnimatic, setShowAnimatic] = useState(false);

  // Drag reorder state
  const [draggedShot, setDraggedShot] = useState<{
    id: string;
    sceneId: string;
  } | null>(null);
  const [dragOverShotId, setDragOverShotId] = useState<string | null>(null);

  // AI Shot Suggestions per scene
  const [suggestingSceneId, setSuggestingSceneId] = useState<string | null>(
    null
  );
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [suggestionsByScene, setSuggestionsByScene] = useState<
    Record<string, SuggestedShot[]>
  >({});

  // Shot Comments state
  const [openCommentsShotId, setOpenCommentsShotId] = useState<string | null>(
    null
  );
  const [commentDraft, setCommentDraft] = useState("");

  const visibleScenes =
    sceneFilter === "all"
      ? project.scenes
      : project.scenes.filter((s) => s.id === sceneFilter);

  const animaticShots = visibleScenes.flatMap((sc) =>
    project.shots.filter((sh) => sh.sceneId === sc.id)
  );

  const filmedCount = project.shots.filter((s) => s.isFilmed).length;
  const totalDuration = project.shots.reduce(
    (sum, s) => sum + (Number(s.durationSec) || 0),
    0
  );

  const nextShotNumberForScene = (sceneId: string, extraOffset = 0) => {
    const sceneIndex =
      project.scenes.findIndex((s) => s.id === sceneId) + 1;
    const existingInScene =
      project.shots.filter((s) => s.sceneId === sceneId).length + extraOffset;
    const letter = String.fromCharCode(65 + (existingInScene % 26));
    return `${Math.max(1, sceneIndex)}${letter}`;
  };

  const addShot = (sceneId: string, template?: Partial<Shot>) => {
    if (readOnly) return;
    const newShot: Shot = {
      id: generateId("sht"),
      sceneId,
      orderIndex: project.shots.length,
      shotNumber: template?.shotNumber || nextShotNumberForScene(sceneId),
      description: template?.description ?? "",
      shotSize: template?.shotSize ?? "Medium",
      movement: template?.movement ?? "Tripod",
      lens: template?.lens ?? "35mm",
      cameraSettings:
        template?.cameraSettings || project.cameraProfile || "4K 24p · 1/50",
      durationSec: template?.durationSec ?? 4,
      storyboardUrl: template?.storyboardUrl ?? null,
      isFilmed: false,
      takes: [],
    };
    onChange({
      ...project,
      shots: [...project.shots, newShot],
    });
  };

  const duplicateShot = (shot: Shot) => {
    if (readOnly) return;
    const clone: Shot = {
      ...shot,
      id: generateId("sht"),
      shotNumber: nextShotNumberForScene(shot.sceneId),
      isFilmed: false,
      takes: [],
    };
    const idx = project.shots.findIndex((s) => s.id === shot.id);
    const next = [...project.shots];
    next.splice(idx + 1, 0, clone);
    onChange({
      ...project,
      shots: next.map((s, i) => ({ ...s, orderIndex: i })),
    });
  };

  const updateShot = (shotId: string, patch: Partial<Shot>) => {
    if (readOnly) return;
    onChange({
      ...project,
      shots: project.shots.map((s) =>
        s.id === shotId ? { ...s, ...patch } : s
      ),
    });
  };

  const deleteShot = (shotId: string) => {
    if (readOnly) return;
    onChange({
      ...project,
      shots: project.shots
        .filter((s) => s.id !== shotId)
        .map((s, idx) => ({ ...s, orderIndex: idx })),
    });
  };

  const addShotComment = (e: React.FormEvent, shot: Shot) => {
    e.preventDefault();
    const text = commentDraft.trim();
    if (readOnly || !text) return;
    const author = loadFriendProfile()?.name || "Crew";
    const nextComment: ShotComment = {
      id: generateId("cmt"),
      author,
      text,
      createdAt: new Date().toISOString(),
    };
    updateShot(shot.id, {
      comments: [...(shot.comments || []), nextComment],
    });
    setCommentDraft("");
  };

  const deleteShotComment = (shot: Shot, commentId: string) => {
    if (readOnly) return;
    updateShot(shot.id, {
      comments: (shot.comments || []).filter((c) => c.id !== commentId),
    });
  };

  const reorderSceneShots = (
    sceneId: string,
    fromSceneIdx: number,
    toSceneIdx: number
  ) => {
    if (readOnly || fromSceneIdx === toSceneIdx) return;
    const sceneShots = project.shots.filter((sh) => sh.sceneId === sceneId);
    if (
      fromSceneIdx < 0 ||
      toSceneIdx < 0 ||
      fromSceneIdx >= sceneShots.length ||
      toSceneIdx >= sceneShots.length
    ) {
      return;
    }

    const reorderedSceneShots = [...sceneShots];
    const [moved] = reorderedSceneShots.splice(fromSceneIdx, 1);
    reorderedSceneShots.splice(toSceneIdx, 0, moved);

    let ptr = 0;
    const merged = project.shots.map((sh) => {
      if (sh.sceneId === sceneId) {
        return reorderedSceneShots[ptr++];
      }
      return sh;
    });

    onChange({
      ...project,
      shots: merged.map((s, idx) => ({ ...s, orderIndex: idx })),
    });
  };

  const autoRenumberScene = (sceneId: string) => {
    if (readOnly) return;
    const sceneNum =
      Math.max(1, project.scenes.findIndex((s) => s.id === sceneId) + 1);
    let count = 0;
    const nextShots = project.shots.map((sh) => {
      if (sh.sceneId !== sceneId) return sh;
      const letter = String.fromCharCode(65 + (count % 26));
      count++;
      return { ...sh, shotNumber: `${sceneNum}${letter}` };
    });
    onChange({ ...project, shots: nextShots });
  };

  const handleSuggestShots = async (scene: Scene) => {
    if (readOnly) return;
    setSuggestingSceneId(scene.id);
    setSuggestError(null);
    try {
      const existing = project.shots
        .filter((s) => s.sceneId === scene.id)
        .map((s) => `${s.shotSize} (${s.movement}): ${s.description}`);

      const res = await fetch("/api/ai/shot-ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneTitle: scene.title,
          location: scene.location,
          timeOfDay: scene.timeOfDay,
          scriptText: scene.scriptText,
          notes: scene.notes,
          cameraProfile: project.cameraProfile,
          existingShots: existing,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        shots?: SuggestedShot[];
      };
      if (!res.ok) {
        throw new Error(data.error || "Could not generate shot ideas.");
      }
      setSuggestionsByScene((prev) => ({
        ...prev,
        [scene.id]: data.shots || [],
      }));
    } catch (err) {
      setSuggestError(
        err instanceof Error ? err.message : "Failed to load AI shot ideas."
      );
    } finally {
      setSuggestingSceneId(null);
    }
  };

  const acceptSuggestion = (sceneId: string, sugIdx: number) => {
    const list = suggestionsByScene[sceneId] || [];
    const chosen = list[sugIdx];
    if (!chosen) return;
    addShot(sceneId, chosen);
    setSuggestionsByScene((prev) => ({
      ...prev,
      [sceneId]: (prev[sceneId] || []).filter((_, i) => i !== sugIdx),
    }));
  };

  const acceptAllSuggestions = (sceneId: string) => {
    const list = suggestionsByScene[sceneId] || [];
    if (list.length === 0 || readOnly) return;
    const newShots: Shot[] = list.map((sug, i) => ({
      id: generateId("sht"),
      sceneId,
      orderIndex: project.shots.length + i,
      shotNumber: nextShotNumberForScene(sceneId, i),
      description: sug.description,
      shotSize: sug.shotSize,
      movement: sug.movement,
      lens: sug.lens,
      cameraSettings: sug.cameraSettings || project.cameraProfile,
      durationSec: sug.durationSec || 4,
      storyboardUrl: null,
      isFilmed: false,
      takes: [],
    }));
    onChange({
      ...project,
      shots: [...project.shots, ...newShots],
    });
    setSuggestionsByScene((prev) => {
      const next = { ...prev };
      delete next[sceneId];
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Summary, Scene Filter & Animatic Launch Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSceneFilter("all")}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
              sceneFilter === "all"
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            All Scenes
          </button>
          {project.scenes.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => setSceneFilter(sc.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
                sceneFilter === sc.id
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {String(idx + 1).padStart(2, "0")} · {sc.title}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[13px] text-[var(--text-secondary)]">
          <span className="font-mono tabular-nums">
            <strong className="font-semibold text-[var(--text-primary)]">
              {filmedCount}/{project.shots.length}
            </strong>{" "}
            filmed
          </span>
          <span className="flex items-center gap-1 font-mono tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            ~{totalDuration}s
          </span>
          <button
            type="button"
            disabled={animaticShots.length === 0}
            onClick={() => setShowAnimatic(true)}
            className="flex h-9 items-center gap-1.5 rounded-full bg-[var(--anchor-bg)] px-4 text-[12px] font-medium text-[var(--anchor-text)] transition-opacity hover:opacity-90 disabled:opacity-40 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            Play Animatic
          </button>
        </div>
      </div>

      {/* Inline AI Suggestion Error */}
      {suggestError && (
        <div className="surface-card flex items-start justify-between gap-3 rounded-[20px] border-red-500/30 px-4 py-3 text-[13px] text-red-600 dark:text-red-400">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{suggestError}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuggestError(null)}
            aria-label="Dismiss error"
            className="rounded-full p-1 hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Scene Groups */}
      <div className="space-y-6">
        {visibleScenes.map((scene) => {
          const sceneShots = project.shots.filter(
            (sh) => sh.sceneId === scene.id
          );
          const suggestions = suggestionsByScene[scene.id] || [];
          const isSuggesting = suggestingSceneId === scene.id;

          return (
            <section
              key={scene.id}
              className="surface-card rounded-[28px] p-5 sm:p-7"
            >
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[18px] font-semibold tracking-[-0.01em]">
                    {scene.title}
                  </h3>
                  <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                    {scene.location || "No location"} · {scene.timeOfDay}
                  </p>
                </div>

                {!readOnly && (
                  <div className="flex flex-wrap items-center gap-2">
                    {sceneShots.length > 1 && (
                      <button
                        type="button"
                        onClick={() => autoRenumberScene(scene.id)}
                        title="Auto-renumber shots in order (1A, 1B, 1C...)"
                        className="flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-2 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] whitespace-nowrap"
                      >
                        <Hash className="h-3.5 w-3.5" />
                        Renumber
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isSuggesting}
                      onClick={() => handleSuggestShots(scene)}
                      className="flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 py-2 text-[12px] font-medium text-[var(--accent)] transition-opacity hover:opacity-85 disabled:opacity-50 whitespace-nowrap"
                    >
                      {isSuggesting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {isSuggesting ? "Thinking..." : "Suggest Shots"}
                    </button>
                    <button
                      type="button"
                      onClick={() => addShot(scene.id)}
                      className="flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-4 py-2 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Shot
                    </button>
                  </div>
                )}
              </div>

              {/* AI Suggested Shots Review Tray */}
              {suggestions.length > 0 && (
                <div className="mb-5 rounded-[20px] border border-[var(--accent-border)] bg-[var(--accent-soft)]/50 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[var(--accent)]">
                      AI Shot Ideas ({suggestions.length})
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => acceptAllSuggestions(scene.id)}
                        className="rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-medium text-white hover:opacity-90"
                      >
                        Add All
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSuggestionsByScene((prev) => {
                            const next = { ...prev };
                            delete next[scene.id];
                            return next;
                          })
                        }
                        aria-label="Dismiss suggestions"
                        className="rounded-full p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {suggestions.map((sug, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[var(--bg-surface-solid)] px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-medium text-[var(--text-primary)]">
                            {sug.description}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                            {sug.shotSize} · {sug.movement} · {sug.lens} ·{" "}
                            {sug.durationSec}s
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => acceptSuggestion(scene.id, idx)}
                          className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-soft)] px-3 py-1.5 text-[12px] font-medium text-[var(--accent)] hover:opacity-85"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {sceneShots.length === 0 ? (
                <div className="rounded-[20px] bg-[var(--bg-subtle)] px-5 py-8 text-center text-[13px] text-[var(--text-secondary)]">
                  No shots planned for this scene yet.
                </div>
              ) : (
                <div className="divide-y hairline-divider">
                  {sceneShots.map((shot, shotIdx) => {
                    const isDragTarget =
                      dragOverShotId === shot.id &&
                      draggedShot?.id !== shot.id &&
                      draggedShot?.sceneId === scene.id;
                    const takeCount = shot.takes?.length || 0;
                    const circleCount =
                      shot.takes?.filter((t) => t.isCircleTake).length || 0;

                    return (
                      <div
                        key={shot.id}
                        draggable={!readOnly}
                        onDragStart={() =>
                          setDraggedShot({ id: shot.id, sceneId: scene.id })
                        }
                        onDragOver={(e) => {
                          if (draggedShot?.sceneId === scene.id) {
                            e.preventDefault();
                            if (draggedShot.id !== shot.id) {
                              setDragOverShotId(shot.id);
                            }
                          }
                        }}
                        onDragLeave={() => {
                          if (dragOverShotId === shot.id) {
                            setDragOverShotId(null);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (
                            draggedShot &&
                            draggedShot.sceneId === scene.id
                          ) {
                            const fromIdx = sceneShots.findIndex(
                              (s) => s.id === draggedShot.id
                            );
                            reorderSceneShots(scene.id, fromIdx, shotIdx);
                          }
                          setDraggedShot(null);
                          setDragOverShotId(null);
                        }}
                        onDragEnd={() => {
                          setDraggedShot(null);
                          setDragOverShotId(null);
                        }}
                        className={`flex flex-col gap-4 py-5 first:pt-2 last:pb-1 transition-all sm:flex-row sm:items-start ${
                          isDragTarget
                            ? "rounded-[18px] bg-[var(--accent-soft)]/40 px-2 ring-1 ring-[var(--accent)]"
                            : ""
                        } ${draggedShot?.id === shot.id ? "opacity-45" : ""}`}
                      >
                        {/* Drag Handle & Reorder Buttons */}
                        {!readOnly && (
                          <div className="flex items-center gap-1 sm:flex-col sm:pt-1">
                            <span
                              title="Drag to reorder shot"
                              className="hidden cursor-grab text-[var(--text-secondary)] opacity-45 hover:opacity-100 active:cursor-grabbing sm:flex"
                            >
                              <GripVertical className="h-4 w-4" />
                            </span>
                            <button
                              type="button"
                              disabled={shotIdx === 0}
                              onClick={() =>
                                reorderSceneShots(scene.id, shotIdx, shotIdx - 1)
                              }
                              aria-label="Move shot up"
                              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-25"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={shotIdx === sceneShots.length - 1}
                              onClick={() =>
                                reorderSceneShots(scene.id, shotIdx, shotIdx + 1)
                              }
                              aria-label="Move shot down"
                              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-25"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}

                        {/* Storyboard Thumbnail Trigger */}
                        <button
                          type="button"
                          disabled={readOnly}
                          onClick={() => setEditingStoryboardShot(shot)}
                          className="group relative flex aspect-video w-full shrink-0 items-center justify-center overflow-hidden rounded-[16px] bg-[var(--bg-subtle)] transition-transform active:scale-[0.98] sm:w-44"
                        >
                          {shot.storyboardUrl ? (
                            <>
                              <img
                                src={shot.storyboardUrl}
                                alt={`Storyboard ${shot.shotNumber}`}
                                className="h-full w-full object-cover"
                              />
                              <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
                                <span className="flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-black">
                                  <PenTool className="h-3 w-3" />
                                  Edit Sketch
                                </span>
                              </div>
                            </>
                          ) : (
                            <div className="flex flex-col items-center gap-1.5 text-[var(--text-secondary)] group-hover:text-[var(--accent)]">
                              <PenTool className="h-4 w-4" />
                              <span className="text-[11px] font-medium">
                                Draw Storyboard
                              </span>
                            </div>
                          )}
                        </button>

                        {/* Shot Details */}
                        <div className="min-w-0 flex-1 space-y-3">
                          <div className="flex items-start gap-2.5">
                            <input
                              type="text"
                              disabled={readOnly}
                              value={shot.shotNumber}
                              onChange={(e) =>
                                updateShot(shot.id, {
                                  shotNumber: e.target.value,
                                })
                              }
                              className="w-14 shrink-0 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-center font-mono text-[12px] font-semibold tabular-nums text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                            />
                            <input
                              type="text"
                              disabled={readOnly}
                              value={shot.description}
                              onChange={(e) =>
                                updateShot(shot.id, {
                                  description: e.target.value,
                                })
                              }
                              placeholder="Describe framing, subject action, or visual beat..."
                              className={`w-full bg-transparent text-[15px] font-medium focus:outline-none ${
                                shot.isFilmed
                                  ? "line-through opacity-55"
                                  : "text-[var(--text-primary)]"
                              }`}
                            />
                          </div>

                          {/* Technical Specs Row */}
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              disabled={readOnly}
                              value={shot.shotSize}
                              onChange={(e) =>
                                updateShot(shot.id, {
                                  shotSize: e.target.value as ShotSize,
                                })
                              }
                              className="rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] focus:outline-none"
                            >
                              {SHOT_SIZES.map((sz) => (
                                <option key={sz} value={sz}>
                                  {sz}
                                </option>
                              ))}
                            </select>

                            <select
                              disabled={readOnly}
                              value={shot.movement}
                              onChange={(e) =>
                                updateShot(shot.id, {
                                  movement: e.target.value as CameraMovement,
                                })
                              }
                              className="rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] focus:outline-none"
                            >
                              {MOVEMENTS.map((mv) => (
                                <option key={mv} value={mv}>
                                  {mv}
                                </option>
                              ))}
                            </select>

                            <input
                              type="text"
                              disabled={readOnly}
                              value={shot.lens}
                              onChange={(e) =>
                                updateShot(shot.id, { lens: e.target.value })
                              }
                              placeholder="Lens"
                              className="w-24 rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
                            />

                            <div className="flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 py-1.5">
                              <Camera className="h-3 w-3 text-[var(--text-secondary)]" />
                              <input
                                type="text"
                                disabled={readOnly}
                                value={shot.cameraSettings}
                                onChange={(e) =>
                                  updateShot(shot.id, {
                                    cameraSettings: e.target.value,
                                  })
                                }
                                placeholder="4K 24p · 1/50"
                                className="w-40 bg-transparent text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
                              />
                            </div>

                            <div className="flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                              <input
                                type="number"
                                min={1}
                                max={600}
                                disabled={readOnly}
                                value={shot.durationSec}
                                onChange={(e) =>
                                  updateShot(shot.id, {
                                    durationSec: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-10 bg-transparent text-right text-[var(--text-primary)] focus:outline-none"
                              />
                              <span>s</span>
                            </div>

                            {takeCount > 0 && (
                              <span className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                                {takeCount} {takeCount === 1 ? "take" : "takes"}
                                {circleCount > 0 && ` · ★ ${circleCount}`}
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setOpenCommentsShotId(
                                  openCommentsShotId === shot.id ? null : shot.id
                                );
                                setCommentDraft("");
                              }}
                              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                                openCommentsShotId === shot.id ||
                                (shot.comments?.length || 0) > 0
                                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                                  : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              }`}
                            >
                              <MessageSquare className="h-3 w-3" />
                              {(shot.comments?.length || 0) > 0
                                ? `${shot.comments!.length} ${
                                    shot.comments!.length === 1 ? "note" : "notes"
                                  }`
                                : "Note"}
                            </button>
                          </div>

                          {/* Inline Crew Comments Drawer */}
                          <AnimatePresence initial={false}>
                            {openCommentsShotId === shot.id && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden"
                              >
                                <div className="mt-2 space-y-2 rounded-[16px] bg-[var(--bg-subtle)] p-3">
                                  {(shot.comments || []).length === 0 ? (
                                    <p className="text-[12px] text-[var(--text-secondary)]">
                                      No crew notes on this shot yet.
                                    </p>
                                  ) : (
                                    <div className="space-y-1.5">
                                      {(shot.comments || []).map((c) => (
                                        <div
                                          key={c.id}
                                          className="flex items-start justify-between gap-2 rounded-[12px] bg-[var(--bg-surface-solid)] px-3 py-2 text-[12px]"
                                        >
                                          <div className="min-w-0">
                                            <span className="font-semibold text-[var(--text-primary)]">
                                              {c.author}
                                            </span>{" "}
                                            <span className="text-[var(--text-secondary)]">
                                              {c.text}
                                            </span>
                                          </div>
                                          {!readOnly && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                deleteShotComment(shot, c.id)
                                              }
                                              aria-label="Delete note"
                                              className="shrink-0 text-[var(--text-secondary)] hover:text-red-500"
                                            >
                                              <X className="h-3.5 w-3.5" />
                                            </button>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  {!readOnly && (
                                    <form
                                      onSubmit={(e) => addShotComment(e, shot)}
                                      className="flex items-center gap-2 pt-1"
                                    >
                                      <input
                                        type="text"
                                        value={commentDraft}
                                        onChange={(e) =>
                                          setCommentDraft(e.target.value)
                                        }
                                        placeholder="Add feedback, lens reminder, or blocking note..."
                                        className="flex-1 rounded-full bg-[var(--bg-surface-solid)] px-3 py-1.5 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                                      />
                                      <button
                                        type="submit"
                                        disabled={!commentDraft.trim()}
                                        className="flex h-7 items-center gap-1 rounded-full bg-[var(--accent)] px-3 text-[11.5px] font-medium text-white disabled:opacity-45"
                                      >
                                        <Send className="h-3 w-3" />
                                        Post
                                      </button>
                                    </form>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Right Actions: Filmed Toggle, Duplicate & Delete */}
                        <div className="flex shrink-0 items-center justify-end gap-1.5 sm:flex-col sm:items-end">
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            type="button"
                            disabled={readOnly}
                            onClick={() =>
                              updateShot(shot.id, { isFilmed: !shot.isFilmed })
                            }
                            className={`flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium transition-colors ${
                              shot.isFilmed
                                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                                : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                            {shot.isFilmed ? "Filmed" : "Mark"}
                          </motion.button>

                          {!readOnly && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => duplicateShot(shot)}
                                title="Duplicate shot"
                                aria-label="Duplicate shot"
                                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteShot(shot.id)}
                                title="Delete shot"
                                aria-label="Delete shot"
                                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-red-500"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Storyboard Modal */}
      <AnimatePresence>
        {editingStoryboardShot && (() => {
          const allIdx = project.shots.findIndex(
            (s) => s.id === editingStoryboardShot.id
          );
          const prevShot = allIdx > 0 ? project.shots[allIdx - 1] : null;
          const parentScene = project.scenes.find(
            (sc) => sc.id === editingStoryboardShot.sceneId
          );
          return (
            <StoryboardCanvas
              initialDataUrl={editingStoryboardShot.storyboardUrl}
              prevStoryboardUrl={prevShot?.storyboardUrl || null}
              shotLabel={`Shot ${editingStoryboardShot.shotNumber} — ${
                editingStoryboardShot.description || "Untitled Shot"
              }`}
              shotContext={{
                description: editingStoryboardShot.description,
                shotSize: editingStoryboardShot.shotSize,
                movement: editingStoryboardShot.movement,
                lens: editingStoryboardShot.lens,
                location: parentScene?.location,
                timeOfDay: parentScene?.timeOfDay,
              }}
              onSave={(dataUrl) => {
                updateShot(editingStoryboardShot.id, { storyboardUrl: dataUrl });
                setEditingStoryboardShot(null);
              }}
              onClose={() => setEditingStoryboardShot(null)}
            />
          );
        })()}
      </AnimatePresence>

      {/* Storyboard Animatic Player Modal */}
      <AnimatePresence>
        {showAnimatic && (
          <AnimaticPlayerModal
            title={
              sceneFilter === "all"
                ? `${project.title} — Full Sequence`
                : project.scenes.find((s) => s.id === sceneFilter)?.title ||
                  project.title
            }
            shots={animaticShots}
            scenes={project.scenes}
            onClose={() => setShowAnimatic(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

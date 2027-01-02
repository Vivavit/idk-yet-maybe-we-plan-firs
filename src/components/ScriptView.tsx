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
  Palette,
  ClipboardCheck,
  Wallet,
  Clapperboard,
  Link2,
  ExternalLink,
  Camera,
  ScrollText,
  PenTool,
  Eye,
  Pencil,
  AlignLeft,
} from "lucide-react";
import {
  BudgetCategory,
  BudgetItem,
  CameraMovement,
  ColorSwatch,
  PrepCategory,
  PrepItem,
  Project,
  ReferenceItem,
  Scene,
  SceneReferenceLink,
  Shot,
  ShotSize,
  TimeOfDay,
} from "@/lib/types";
import { generateId } from "@/lib/db";
import { parseScriptHeadingsOffline } from "@/lib/scriptParser";
import { formatScreenplayText } from "@/lib/scriptFormat";
import { TeleprompterModal } from "./TeleprompterModal";
import { AiScriptWriterModal } from "./AiScriptWriterModal";
import { ScreenplayPreview } from "./ScreenplayPreview";
import {
  dispatchCapyCommand,
  dispatchFlyToTabs,
  FlyTokenItem,
  getMascotName,
  setCapyAiActivity,
  updateCapyAiLabel,
  useMascotAnimal,
} from "@/lib/mascot";
import { CuteAnimalArt } from "./CuteAnimalArt";

const TIMES_OF_DAY: TimeOfDay[] = ["Day", "Golden Hour", "Night", "Indoor"];
const SPRING = { type: "spring" as const, stiffness: 380, damping: 32 };

const FILM_LOOK_PRESETS: { name: string; colors: string[] }[] = [
  {
    name: "Kodak 2383 Warm",
    colors: ["#E6A556", "#F4E6D4", "#A44E34", "#3B4A3E", "#191512"],
  },
  {
    name: "Teal & Orange",
    colors: ["#F09242", "#2C8FA3", "#1A4A5A", "#D7C9B8", "#0E161E"],
  },
  {
    name: "Neon Night",
    colors: ["#F43F5E", "#38BDF8", "#A855F7", "#1E1B4B", "#090B14"],
  },
  {
    name: "Natural Doc",
    colors: ["#D8D2C5", "#8B9588", "#5E6B73", "#3B3E3F", "#1B1D1F"],
  },
  {
    name: "Noir Mono",
    colors: ["#F5F5F4", "#A8A29E", "#57534E", "#292524", "#0C0A09"],
  },
  {
    name: "Pastel Indie",
    colors: ["#F6B8A8", "#F9E2B6", "#A7D7C5", "#9BB7D4", "#3E3A4B"],
  },
];

function isSafeHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function inferShotSizeFromText(text: string): ShotSize {
  const lower = text.toLowerCase();
  if (/\b(extreme\s+close|close-?up|ecu|mcu|cu\b)/.test(lower)) return "Close-Up";
  if (/\b(wide|establishing|master\s+shot|ws\b|ews\b)/.test(lower)) return "Wide";
  if (/\b(pov|point\s+of\s+view)\b/.test(lower)) return "POV";
  if (/\b(over-?the-?shoulder|over-?shoulder|ots)\b/.test(lower)) {
    return "Over-Shoulder";
  }
  if (/\b(detail|insert|macro)\b/.test(lower)) return "Detail";
  return "Medium";
}

function extractSelectionOrCurrentLine(
  el: HTMLTextAreaElement | null,
  fallbackText: string
): string {
  if (!el) return fallbackText.trim();
  const value = el.value || "";
  const start = el.selectionStart ?? 0;
  const end = el.selectionEnd ?? 0;
  if (end > start) {
    return value.slice(start, end).replace(/\s+/g, " ").trim();
  }
  // Grab the line under the cursor
  const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
  const nextNewline = value.indexOf("\n", start);
  const lineEnd = nextNewline === -1 ? value.length : nextNewline;
  const line = value.slice(lineStart, lineEnd).trim();
  return line || fallbackText.trim();
}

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

interface ProposedMoodIdea {
  sceneIndex: number;
  caption: string;
  vibeTag: string;
}

interface ProposedPrepItem {
  category: PrepCategory;
  title: string;
  detail: string;
  timeSlot: string;
}

interface ProposedBudgetItem {
  category: BudgetCategory;
  title: string;
  estimated: number;
  notes: string;
}

interface BreakdownPreview {
  source: "offline";
  scenes: ProposedScene[];
  shots: ProposedShot[];
}

interface AutoPlanPreview {
  logline: string;
  targetLut: string;
  scenes: ProposedScene[];
  shots: ProposedShot[];
  colorPalette: { name: string; hex: string }[];
  moodIdeas: ProposedMoodIdea[];
  prepItems: ProposedPrepItem[];
  budgetCap: number;
  budgetItems: ProposedBudgetItem[];
  includeScenesShots: boolean;
  includeMoodboard: boolean;
  includePrep: boolean;
  includeBudget: boolean;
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

  // AI Auto-Plan & Local Split Preview state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiProgressText, setAiProgressText] = useState(
    "Running Scenes & Shots + Look, Prep & Budget in parallel..."
  );
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuccess, setAiSuccess] = useState<string | null>(null);
  const [preview, setPreview] = useState<BreakdownPreview | null>(null);
  const [autoPlan, setAutoPlan] = useState<AutoPlanPreview | null>(null);
  const [teleprompterSource, setTeleprompterSource] = useState<string | null>(
    null
  );
  const [showScriptWriter, setShowScriptWriter] = useState(false);
  const [mascotAnimal] = useMascotAnimal();
  const mascotName = getMascotName(mascotAnimal);

  // Local fast-typing buffer for Full Script so typing is 0ms lag
  const [draftFullScript, setDraftFullScript] = useState<string>(
    project.fullScript || ""
  );
  const [fullScriptViewMode, setFullScriptViewMode] = useState<
    "formatted" | "edit"
  >((project.fullScript || "").trim() ? "formatted" : "edit");
  const fullScriptFocusedRef = useRef(false);
  const fullScriptTextareaRef = useRef<HTMLTextAreaElement>(null);
  const sceneScriptTextareaRef = useRef<HTMLTextAreaElement>(null);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Scene Look reference link inputs
  const [refLinkUrl, setRefLinkUrl] = useState("");
  const [refLinkLabel, setRefLinkLabel] = useState("");
  const [refLinkError, setRefLinkError] = useState<string | null>(null);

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

  const handleCleanFormatFullScript = () => {
    if (readOnly || !draftFullScript.trim()) return;
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const cleaned = formatScreenplayText(draftFullScript);
    setDraftFullScript(cleaned);
    onChange({ ...project, fullScript: cleaned });
    setAiError(null);
    setAiSuccess(
      "Script formatted with clean line breaks for Scenes, Visual, Sound & Dialogue."
    );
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

  const createShotFromScriptLine = (
    source: "full" | "scene",
    targetSceneId?: string
  ) => {
    if (readOnly) return;
    const scene =
      project.scenes.find((s) => s.id === (targetSceneId || activeScene?.id)) ||
      project.scenes[0];
    if (!scene) return;

    const el =
      source === "full"
        ? fullScriptTextareaRef.current
        : sceneScriptTextareaRef.current;
    const rawLine = extractSelectionOrCurrentLine(
      el,
      source === "scene" ? scene.title : ""
    );
    const cleaned = rawLine.replace(/^[-•*]\s*/, "").slice(0, 180).trim();
    if (!cleaned) {
      setAiError(
        "Highlight a line or place your cursor on a beat in the script to turn it into a shot."
      );
      return;
    }

    const sceneIndex =
      project.scenes.findIndex((s) => s.id === scene.id) + 1;
    const existingInScene = project.shots.filter(
      (sh) => sh.sceneId === scene.id
    ).length;
    const letter = String.fromCharCode(65 + (existingInScene % 26));
    const shotNumber = `${Math.max(1, sceneIndex)}${letter}`;

    const newShot: Shot = {
      id: generateId("sht"),
      sceneId: scene.id,
      orderIndex: project.shots.length,
      shotNumber,
      description: cleaned,
      shotSize: inferShotSizeFromText(cleaned),
      movement: "Tripod",
      lens: "35mm",
      cameraSettings: project.cameraProfile || "4K 24p · 1/50",
      durationSec: 4,
      storyboardUrl: null,
      isFilmed: false,
      takes: [],
    };

    setAiError(null);
    onChange({
      ...project,
      shots: [...project.shots, newShot],
    });
    setAiSuccess(
      `Created Shot ${shotNumber} (${newShot.shotSize}) in Shots & Boards: "${cleaned.slice(0, 64)}${cleaned.length > 64 ? "…" : ""}"`
    );
  };

  const addSceneReferenceLink = (e: React.FormEvent, scene: Scene) => {
    e.preventDefault();
    if (readOnly) return;
    const trimmedUrl = refLinkUrl.trim();
    if (!trimmedUrl) return;
    const normalized = /^https?:\/\//i.test(trimmedUrl)
      ? trimmedUrl
      : `https://${trimmedUrl}`;
    if (!isSafeHttpUrl(normalized)) {
      setRefLinkError("Enter a valid https:// link (ShotDeck, YouTube, Vimeo, etc.)");
      return;
    }
    let fallbackLabel = normalized;
    try {
      fallbackLabel = new URL(normalized).hostname.replace(/^www\./, "");
    } catch {
      fallbackLabel = "Reference Link";
    }
    const nextLink: SceneReferenceLink = {
      id: generateId("lnk"),
      label: refLinkLabel.trim() || fallbackLabel,
      url: normalized,
    };
    updateScene(scene.id, {
      referenceLinks: [...(scene.referenceLinks || []), nextLink],
    });
    setRefLinkUrl("");
    setRefLinkLabel("");
    setRefLinkError(null);
  };

  const removeSceneReferenceLink = (scene: Scene, linkId: string) => {
    if (readOnly) return;
    updateScene(scene.id, {
      referenceLinks: (scene.referenceLinks || []).filter(
        (l) => l.id !== linkId
      ),
    });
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

  type AutoPlanApiPayload = {
    error?: string;
    logline?: string;
    targetLut?: string;
    scenes?: Omit<ProposedScene, "selected">[];
    shots?: Omit<ProposedShot, "selected">[];
    colorPalette?: { name: string; hex: string }[];
    moodIdeas?: ProposedMoodIdea[];
    prepItems?: ProposedPrepItem[];
    budgetCap?: number;
    budgetItems?: ProposedBudgetItem[];
  };

  const fetchAutoPlanParallel = async (
    scriptText: string,
    titleForPlan: string,
    onProgress?: (msg: string) => void
  ): Promise<AutoPlanApiPayload> => {
    const res = await fetch("/api/ai/auto-plan", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        script: scriptText,
        cameraProfile: project.cameraProfile,
        title: titleForPlan,
        stream: true,
      }),
    });

    const contentType = res.headers.get("content-type") || "";
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || "Auto-Plan Shoot failed.");
    }

    if (!contentType.includes("text/event-stream") || !res.body) {
      return (await res.json()) as AutoPlanApiPayload;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalData: AutoPlanApiPayload | null = null;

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
          message?: string;
          error?: string;
          data?: AutoPlanApiPayload;
        };
        try {
          evt = JSON.parse(jsonStr);
        } catch {
          continue;
        }

        if (evt.type === "progress" && evt.message) {
          onProgress?.(evt.message);
        } else if (evt.type === "error") {
          throw new Error(evt.error || "Auto-Plan Shoot failed.");
        } else if (evt.type === "done" && evt.data) {
          finalData = evt.data;
        }
      }
    }

    if (!finalData) {
      throw new Error("Auto-Plan ended before returning results. Please try again.");
    }
    return finalData;
  };

  const handleAutoPlanShoot = async () => {
    if (readOnly) return;
    const scriptText = draftFullScript.trim();
    if (!scriptText) {
      setAiError(
        "Write or paste your full script before running Auto-Plan Shoot."
      );
      return;
    }
    setAiLoading(true);
    setAiProgressText(
      "Capy is running Scenes & Shots + Look, Prep & Budget in parallel..."
    );
    setAiError(null);
    setAiSuccess(null);
    setCapyAiActivity(true, "Capy is auto-planning your shoot in parallel...");
    try {
      const data = await fetchAutoPlanParallel(
        scriptText,
        project.title,
        (msg) => {
          setAiProgressText(msg);
          updateCapyAiLabel(msg);
        }
      );
      if (!data.scenes || data.scenes.length === 0) {
        throw new Error("AI did not find any scenes in this script.");
      }
      setAutoPlan({
        logline: data.logline || "",
        targetLut: data.targetLut || "",
        scenes: data.scenes.map((sc) => ({
          ...sc,
          scriptText: formatScreenplayText(sc.scriptText || ""),
          selected: true,
        })),
        shots: (data.shots || []).map((sh) => ({ ...sh, selected: true })),
        colorPalette: data.colorPalette || [],
        moodIdeas: data.moodIdeas || [],
        prepItems: data.prepItems || [],
        budgetCap: typeof data.budgetCap === "number" ? data.budgetCap : 0,
        budgetItems: data.budgetItems || [],
        includeScenesShots: true,
        includeMoodboard: true,
        includePrep: true,
        includeBudget: true,
      });
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : "Could not reach Auto-Plan service. You can still use Split Headings offline."
      );
    } finally {
      setAiLoading(false);
      setCapyAiActivity(false);
    }
  };

  const commitAutoPlan = (
    plan: AutoPlanPreview,
    mode: "append" | "replace",
    overrides?: { fullScript?: string; title?: string; logline?: string },
    flyOrigin?: { x: number; y: number }
  ) => {
    if (readOnly) return;

    const now = new Date().toISOString();
    const shouldReplaceTitle =
      overrides?.title &&
      (!project.title.trim() ||
        /^untitled|^new shoot/i.test(project.title.trim()));
    const nextTitle = shouldReplaceTitle ? overrides.title! : project.title;
    const nextFullScript = overrides?.fullScript ?? draftFullScript;

    let nextLogline = overrides?.logline || project.logline;
    let nextTargetLut = project.targetLut;
    let nextScenes = [...project.scenes];
    let nextShots = [...project.shots];
    let nextPalette: ColorSwatch[] = [...(project.colorPalette || [])];
    let nextReferences: ReferenceItem[] = [...project.references];
    let nextPrepItems: PrepItem[] = [...project.prepItems];
    let nextBudgetItems: BudgetItem[] = [...(project.budgetItems || [])];
    let nextBudgetCap = project.budgetCap ?? 0;

    const sceneIdByOriginalIdx = new Map<number, { id: string; num: number }>();
    let firstCreatedSceneId: string | null = null;
    const summaryParts: string[] = [];

    if (plan.includeScenesShots) {
      if (plan.logline && (mode === "replace" || !nextLogline.trim())) {
        nextLogline = overrides?.logline || plan.logline;
      }

      const selectedSceneEntries = plan.scenes
        .map((sc, originalIdx) => ({ sc, originalIdx }))
        .filter((entry) => entry.sc.selected);

      if (selectedSceneEntries.length > 0) {
        const baseScenes = mode === "replace" ? [] : [...project.scenes];
        const baseShots = mode === "replace" ? [] : [...project.shots];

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

        plan.shots.forEach((sh) => {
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

        nextScenes = [...baseScenes, ...createdScenes];
        nextShots = [...baseShots, ...createdShots];
        firstCreatedSceneId = createdScenes[0]?.id || null;
        summaryParts.push(
          `${createdScenes.length} scenes & ${createdShots.length} shots`
        );
      }
    }

    if (plan.includeMoodboard) {
      if (plan.targetLut && (mode === "replace" || !nextTargetLut.trim())) {
        nextTargetLut = plan.targetLut;
      }

      if (plan.colorPalette.length > 0) {
        const createdSwatches: ColorSwatch[] = plan.colorPalette.map((sw) => ({
          id: generateId("clr"),
          name: sw.name,
          hex: sw.hex,
        }));
        if (mode === "replace" || nextPalette.length === 0) {
          nextPalette = createdSwatches;
        } else {
          const existingHexes = new Set(
            nextPalette.map((s) => s.hex.toUpperCase())
          );
          const uniqueNew = createdSwatches.filter(
            (s) => !existingHexes.has(s.hex.toUpperCase())
          );
          nextPalette = [...nextPalette, ...uniqueNew];
        }
      }

      if (plan.moodIdeas.length > 0) {
        const createdRefs: ReferenceItem[] = plan.moodIdeas.map((m) => ({
          id: generateId("ref"),
          sceneId:
            m.sceneIndex >= 0
              ? sceneIdByOriginalIdx.get(m.sceneIndex)?.id || null
              : null,
          imageUrl: "",
          sourceUrl: "",
          caption: m.caption,
          vibeTag: m.vibeTag || "Look",
          createdAt: now,
        }));
        nextReferences =
          mode === "replace"
            ? createdRefs
            : [...createdRefs, ...project.references];
      }

      summaryParts.push(
        `${plan.colorPalette.length} swatches & ${plan.moodIdeas.length} look notes`
      );
    }

    if (plan.includePrep && plan.prepItems.length > 0) {
      const createdPrep: PrepItem[] = plan.prepItems.map((item) => ({
        id: generateId("prp"),
        category: item.category,
        title: item.title,
        detail: item.detail,
        timeSlot: item.timeSlot,
        isDone: false,
      }));
      nextPrepItems =
        mode === "replace" ? createdPrep : [...project.prepItems, ...createdPrep];
      summaryParts.push(`${createdPrep.length} prep items`);
    }

    if (plan.includeBudget && plan.budgetItems.length > 0) {
      const createdBudget: BudgetItem[] = plan.budgetItems.map((item) => ({
        id: generateId("bdg"),
        category: item.category,
        title: item.title,
        estimated: item.estimated,
        actual: 0,
        isPaid: false,
        notes: item.notes,
      }));
      nextBudgetItems =
        mode === "replace"
          ? createdBudget
          : [...(project.budgetItems || []), ...createdBudget];
      const totalEstimated = nextBudgetItems.reduce(
        (sum, b) => sum + b.estimated,
        0
      );
      if (mode === "replace" || !nextBudgetCap) {
        nextBudgetCap = Math.max(plan.budgetCap, totalEstimated);
      } else {
        nextBudgetCap = Math.max(nextBudgetCap, totalEstimated);
      }
      summaryParts.push(`${createdBudget.length} budget lines`);
    }

    if (summaryParts.length === 0) {
      setAutoPlan(null);
      return;
    }

    setDraftFullScript(nextFullScript);
    onChange({
      ...project,
      title: nextTitle,
      logline: nextLogline,
      targetLut: nextTargetLut,
      fullScript: nextFullScript,
      scenes: nextScenes,
      shots: nextShots,
      colorPalette: nextPalette,
      references: nextReferences,
      prepItems: nextPrepItems,
      budgetCap: nextBudgetCap,
      budgetItems: nextBudgetItems,
    });

    if (firstCreatedSceneId) {
      setSelectedSceneId(firstCreatedSceneId);
    }

    // Launch choreographed Fly-to-Tabs tokens for every populated destination
    const flyItems: FlyTokenItem[] = [];
    if (plan.includeScenesShots) {
      const selectedSceneCount = plan.scenes.filter((s) => s.selected).length;
      const selectedShotCount = plan.shots.filter((s) => s.selected).length;
      if (selectedSceneCount > 0) {
        flyItems.push({
          targetTab: "script",
          label: selectedSceneCount === 1 ? "Scene" : "Scenes",
          count: selectedSceneCount,
          kind: "scene",
          accentHex: "#2563EB",
        });
      }
      if (selectedShotCount > 0) {
        flyItems.push({
          targetTab: "shots",
          label: selectedShotCount === 1 ? "Shot" : "Shots",
          count: selectedShotCount,
          kind: "shot",
          accentHex: "#0284C7",
        });
      }
    }
    if (plan.includeMoodboard) {
      if (plan.colorPalette.length > 0) {
        flyItems.push({
          targetTab: "moodboard",
          label: "Swatches",
          count: plan.colorPalette.length,
          kind: "palette",
          accentHex: plan.colorPalette[0]?.hex || "#D97706",
        });
      }
      if (plan.moodIdeas.length > 0) {
        flyItems.push({
          targetTab: "moodboard",
          label: "Look Notes",
          count: plan.moodIdeas.length,
          kind: "mood",
          accentHex: "#7C3AED",
        });
      }
    }
    if (plan.includePrep && plan.prepItems.length > 0) {
      flyItems.push({
        targetTab: "prep",
        label: "Prep Items",
        count: plan.prepItems.length,
        kind: "prep",
        accentHex: "#059669",
      });
    }
    if (plan.includeBudget && plan.budgetItems.length > 0) {
      flyItems.push({
        targetTab: "prep",
        label: "Budget Lines",
        count: plan.budgetItems.length,
        kind: "budget",
        accentHex: "#D97706",
      });
    }

    if (flyItems.length > 0 && typeof window !== "undefined") {
      const origin = flyOrigin || {
        x: window.innerWidth * 0.55,
        y: window.innerHeight * 0.5,
      };
      dispatchFlyToTabs({ origin, items: flyItems });
      dispatchCapyCommand({
        type: "celebrate",
        quote: "All sorted into your tabs!",
      });
    }

    setAutoPlan(null);
    setAiSuccess(`Auto-Plan applied (${summaryParts.join(", ")}).`);
  };

  const applyAutoPlan = (
    mode: "append" | "replace",
    e?: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (!autoPlan || readOnly) return;
    const rect = e?.currentTarget.getBoundingClientRect();
    const origin = rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : undefined;
    commitAutoPlan(autoPlan, mode, undefined, origin);
  };

  const handleApplyGeneratedScriptOnly = (result: {
    suggestedTitle: string;
    logline: string;
    fullScript: string;
  }) => {
    if (readOnly) return;
    const formatted = formatScreenplayText(result.fullScript);
    const shouldReplaceTitle =
      result.suggestedTitle &&
      (!project.title.trim() ||
        /^untitled|^new shoot/i.test(project.title.trim()));
    setDraftFullScript(formatted);
    setFullScriptViewMode("formatted");
    onChange({
      ...project,
      title: shouldReplaceTitle ? result.suggestedTitle : project.title,
      logline: result.logline || project.logline,
      fullScript: formatted,
    });
    setAiError(null);
    setAiSuccess(
      "AI script inserted! Edit freely, or click Auto-Plan Shoot anytime to build scenes & shots."
    );
  };

  const handleConfirmScriptAndAutoGen = async (result: {
    suggestedTitle: string;
    logline: string;
    fullScript: string;
  }) => {
    if (readOnly) return;
    const formatted = formatScreenplayText(result.fullScript);
    setDraftFullScript(formatted);
    setFullScriptViewMode("formatted");
    setAiError(null);
    setAiSuccess(null);

    let data: AutoPlanApiPayload;
    try {
      data = await fetchAutoPlanParallel(
        formatted,
        result.suggestedTitle || project.title,
        (msg) => {
          updateCapyAiLabel(msg);
        }
      );
    } catch (err) {
      handleApplyGeneratedScriptOnly({ ...result, fullScript: formatted });
      throw err instanceof Error
        ? err
        : new Error("Could not auto-generate scenes from this script.");
    }

    if (!data.scenes || data.scenes.length === 0) {
      // Still keep the confirmed script saved even if auto-plan failed
      handleApplyGeneratedScriptOnly({ ...result, fullScript: formatted });
      throw new Error(
        data.error || "Could not auto-generate scenes from this script."
      );
    }

    const fullPlan: AutoPlanPreview = {
      logline: result.logline || data.logline || "",
      targetLut: data.targetLut || "",
      scenes: data.scenes.map((sc) => ({
        ...sc,
        scriptText: formatScreenplayText(sc.scriptText || ""),
        selected: true,
      })),
      shots: (data.shots || []).map((sh) => ({ ...sh, selected: true })),
      colorPalette: data.colorPalette || [],
      moodIdeas: data.moodIdeas || [],
      prepItems: data.prepItems || [],
      budgetCap: typeof data.budgetCap === "number" ? data.budgetCap : 0,
      budgetItems: data.budgetItems || [],
      includeScenesShots: true,
      includeMoodboard: true,
      includePrep: true,
      includeBudget: true,
    };

    commitAutoPlan(fullPlan, "replace", {
      fullScript: formatted,
      title: result.suggestedTitle,
      logline: result.logline,
    });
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

      {/* Live AI Studio Companion Working Card while Auto-Plan runs */}
      <AnimatePresence>
        {aiLoading && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={SPRING}
            className="surface-card flex items-center gap-4 rounded-[22px] border-[var(--accent-border)] px-5 py-4"
          >
            <CuteAnimalArt
              framed
              mood="working"
              className="h-16 w-16"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                {mascotName} is planning your shoot in parallel...
              </p>
              <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                {aiProgressText}
              </p>
              <div className="mt-2.5 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-[var(--bg-subtle)]">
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
          </motion.div>
        )}
      </AnimatePresence>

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

      {/* Inline AI Auto-Plan Success Notice */}
      {aiSuccess && (
        <div className="surface-card flex items-center justify-between gap-3 rounded-[20px] border-emerald-500/30 px-4 py-3 text-[13px] text-emerald-700 dark:text-emerald-300">
          <div className="flex items-center gap-2.5">
            <Check className="h-4 w-4 shrink-0" />
            <span>{aiSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setAiSuccess(null)}
            aria-label="Dismiss notice"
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

              <div className="flex flex-wrap items-center gap-2">
                {draftFullScript.trim() && (
                  <div className="inline-flex rounded-full bg-[var(--bg-subtle)] p-0.5 border border-[var(--border-hairline)]">
                    <button
                      type="button"
                      onClick={() => setFullScriptViewMode("formatted")}
                      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                        fullScriptViewMode === "formatted"
                          ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Eye className="h-3 w-3" />
                      Formatted
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFullScriptViewMode("edit");
                        setTimeout(
                          () => fullScriptTextareaRef.current?.focus(),
                          30
                        );
                      }}
                      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                        fullScriptViewMode === "edit"
                          ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                  </div>
                )}
                {!readOnly && draftFullScript.trim() && (
                  <button
                    type="button"
                    onClick={handleCleanFormatFullScript}
                    title="Auto-insert clean line breaks before every Scene, Visual, Sound, and Dialogue line"
                    className="flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] whitespace-nowrap"
                  >
                    <AlignLeft className="h-3.5 w-3.5" />
                    Clean Format
                  </button>
                )}
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setShowScriptWriter(true)}
                    title="Let AI write your complete script from an idea, then confirm with one click to auto-generate scenes, shots, palette, prep & budget"
                    className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-[0_6px_16px_rgba(37,99,235,0.28)] hover:opacity-95 whitespace-nowrap"
                  >
                    <PenTool className="h-3.5 w-3.5" />
                    AI Write Script
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTeleprompterSource("full")}
                  title="Read Full Script in fullscreen Teleprompter with auto-scroll & voice follow"
                  className="flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 py-1.5 text-[12px] font-medium text-[var(--accent)] hover:opacity-85 whitespace-nowrap"
                >
                  <ScrollText className="h-3.5 w-3.5" />
                  Teleprompter
                </button>
                {!readOnly && (
                  <>
                    <button
                      type="button"
                      disabled={aiLoading}
                      onClick={handleAutoPlanShoot}
                      title="Auto-fill logline, scenes, shot list, color palette, mood notes, shoot prep, and starter budget from your script"
                      className="flex items-center gap-1.5 rounded-full bg-[var(--anchor-bg)] px-3.5 py-1.5 text-[12px] font-medium text-[var(--anchor-text)] transition-opacity hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                    >
                      {aiLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {aiLoading ? "Planning Shoot..." : "Auto-Plan Shoot"}
                    </button>
                    <button
                      type="button"
                      onClick={() => createShotFromScriptLine("full")}
                      title="Turn highlighted text (or current line) into a new Shot card"
                      className="flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] whitespace-nowrap"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      + Shot from Line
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
                  </>
                )}
              </div>
            </div>

            {fullScriptViewMode === "formatted" && draftFullScript.trim() ? (
              <div className="flex flex-1 flex-col rounded-[20px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-5 sm:p-6">
                <div className="max-h-[640px] flex-1 overflow-y-auto pr-1">
                  <ScreenplayPreview text={draftFullScript} />
                </div>
                {!readOnly && (
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-[11px] text-[var(--text-secondary)]">
                    <span>
                      Visual screenplay view — scenes, visuals, sound & dialogue
                      are highlighted automatically.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setFullScriptViewMode("edit");
                        setTimeout(
                          () => fullScriptTextareaRef.current?.focus(),
                          30
                        );
                      }}
                      className="flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline whitespace-nowrap ml-3"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit raw text
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <textarea
                ref={fullScriptTextareaRef}
                disabled={readOnly}
                rows={layoutMode === "full" ? 20 : 18}
                value={draftFullScript}
                onFocus={() => {
                  fullScriptFocusedRef.current = true;
                }}
                onBlur={handleFullScriptBlur}
                onChange={(e) => handleFullScriptInput(e.target.value)}
                placeholder="Write or paste your full script here — highlight any beat and click + Shot from Line, or click AI Write Script..."
                className="w-full flex-1 resize-y rounded-[20px] bg-[var(--bg-subtle)] p-5 font-mono text-[14px] leading-[1.75] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
              />
            )}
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
                          {String(idx + 1).padStart(2, "0")} · Day{" "}
                          {scene.shootDay || 1} · {scene.timeOfDay}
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
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTeleprompterSource(activeScene.id)}
                      title="Open this scene in fullscreen Teleprompter"
                      className="flex h-9 items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 text-[12px] font-medium text-[var(--accent)] transition-opacity hover:opacity-85 whitespace-nowrap"
                    >
                      <ScrollText className="h-3.5 w-3.5" />
                      Teleprompter
                    </button>
                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          disabled={activeSceneIndex <= 0}
                          onClick={() =>
                            reorderScenes(
                              activeSceneIndex,
                              activeSceneIndex - 1
                            )
                          }
                          title="Move scene earlier"
                          aria-label="Move scene earlier"
                          className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-30"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={
                            activeSceneIndex >= project.scenes.length - 1
                          }
                          onClick={() =>
                            reorderScenes(
                              activeSceneIndex,
                              activeSceneIndex + 1
                            )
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
                      </>
                    )}
                  </div>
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

                  <select
                    disabled={readOnly}
                    aria-label="Shoot day"
                    value={activeScene.shootDay || 1}
                    onChange={(e) =>
                      updateScene(activeScene.id, {
                        shootDay: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="rounded-full bg-[var(--bg-subtle)] px-3.5 py-2 text-[12.5px] font-medium text-[var(--text-primary)] focus:outline-none"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                      <option key={day} value={day}>
                        Day {day}
                      </option>
                    ))}
                  </select>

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
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                      <FileText className="h-3.5 w-3.5" />
                      Scene Beats, Voiceover & Dialogue
                    </label>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() =>
                          createShotFromScriptLine("scene", activeScene.id)
                        }
                        title="Highlight any beat or place cursor on a line to create a linked Shot card"
                        className="flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11.5px] font-medium text-[var(--accent)] transition-opacity hover:opacity-85 whitespace-nowrap"
                      >
                        <Camera className="h-3 w-3" />
                        Turn Selection into Shot
                      </button>
                    )}
                  </div>
                  <textarea
                    ref={sceneScriptTextareaRef}
                    disabled={readOnly}
                    rows={7}
                    value={activeScene.scriptText}
                    onChange={(e) =>
                      updateScene(activeScene.id, {
                        scriptText: e.target.value,
                      })
                    }
                    placeholder="Dialogue, voiceover lines, or action for this scene... Highlight any line and click 'Turn Selection into Shot'."
                    className="w-full resize-y rounded-[18px] bg-[var(--bg-subtle)] p-4 text-[14px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                  />
                </div>

                {/* Director & Lighting Notes + Continuity Notes */}
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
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
                  <div>
                    <label className="mb-2 block text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                      Continuity, Wardrobe & Props
                    </label>
                    <textarea
                      disabled={readOnly}
                      rows={3}
                      value={activeScene.continuityNotes || ""}
                      onChange={(e) =>
                        updateScene(activeScene.id, {
                          continuityNotes: e.target.value,
                        })
                      }
                      placeholder="Jacket color, hair, coffee cup level, props on table..."
                      className="w-full resize-none rounded-[18px] bg-[var(--bg-subtle)] p-4 text-[14px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                    />
                  </div>
                </div>

                {/* Lightweight Scene Look Card (Film Palette + Reference Links, Zero Image Bloat) */}
                <div className="mt-5 border-t hairline-divider pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                      <Palette className="h-3.5 w-3.5 text-[var(--accent)]" />
                      Scene Look Palette & References
                    </span>
                    {activeScene.lookPreset && (
                      <span className="text-[12px] font-medium text-[var(--text-primary)]">
                        {activeScene.lookPreset}
                      </span>
                    )}
                  </div>

                  {/* Film Stock Color Grade Presets */}
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {FILM_LOOK_PRESETS.map((preset) => {
                      const active = activeScene.lookPreset === preset.name;
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          disabled={readOnly}
                          onClick={() =>
                            updateScene(activeScene.id, {
                              lookPreset: active ? undefined : preset.name,
                              lookColors: active ? undefined : preset.colors,
                            })
                          }
                          className={`flex flex-col gap-1.5 rounded-[14px] p-2.5 text-left transition-all ${
                            active
                              ? "bg-[var(--accent-soft)] ring-1 ring-[var(--accent-border)]"
                              : "bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)]/50"
                          }`}
                        >
                          <div className="flex h-3.5 w-full overflow-hidden rounded-full">
                            {preset.colors.map((hex) => (
                              <span
                                key={hex}
                                className="flex-1"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          <span className="truncate text-[11.5px] font-medium text-[var(--text-primary)]">
                            {preset.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Clickable Reference Links (ShotDeck / YouTube / Vimeo / Pinterest) */}
                  <div className="mt-4">
                    {(activeScene.referenceLinks || []).length > 0 && (
                      <div className="mb-2.5 flex flex-wrap gap-2">
                        {(activeScene.referenceLinks || []).map((lnk) => (
                          <div
                            key={lnk.id}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] py-1 pl-3 pr-2 text-[12px]"
                          >
                            <a
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" />
                              <span className="max-w-[180px] truncate">
                                {lnk.label}
                              </span>
                            </a>
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() =>
                                  removeSceneReferenceLink(activeScene, lnk.id)
                                }
                                aria-label={`Remove ${lnk.label}`}
                                className="rounded-full p-0.5 text-[var(--text-secondary)] hover:bg-black/10 hover:text-red-500"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {!readOnly && (
                      <form
                        onSubmit={(e) => addSceneReferenceLink(e, activeScene)}
                        className="flex flex-col gap-2 sm:flex-row"
                      >
                        <div className="relative flex-1">
                          <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
                          <input
                            type="text"
                            value={refLinkUrl}
                            onChange={(e) => {
                              setRefLinkUrl(e.target.value);
                              if (refLinkError) setRefLinkError(null);
                            }}
                            placeholder="Paste reference link (ShotDeck, YouTube, Vimeo, Pinterest)..."
                            className="w-full rounded-full bg-[var(--bg-subtle)] py-2 pl-9 pr-3.5 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                          />
                        </div>
                        <input
                          type="text"
                          value={refLinkLabel}
                          onChange={(e) => setRefLinkLabel(e.target.value)}
                          placeholder="Label (optional)"
                          className="w-full rounded-full bg-[var(--bg-subtle)] px-3.5 py-2 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)] sm:w-36"
                        />
                        <button
                          type="submit"
                          className="flex h-9 shrink-0 items-center justify-center gap-1 rounded-full bg-[var(--anchor-bg)] px-4 text-[12px] font-medium text-[var(--anchor-text)] hover:opacity-90 whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Link
                        </button>
                      </form>
                    )}
                    {refLinkError && (
                      <p className="mt-1.5 text-[11.5px] text-red-500">
                        {refLinkError}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Review & Apply Offline Heading Split Modal */}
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
                    Offline Heading Split
                  </p>
                  <h3 className="text-[18px] font-semibold tracking-[-0.02em]">
                    Review {preview.scenes.filter((s) => s.selected).length}{" "}
                    scenes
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
                {preview.scenes.map((sc, scIdx) => (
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
                      </div>
                    </div>
                  </div>
                ))}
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

      {/* Review & Apply Full Auto-Plan Shoot Modal */}
      <AnimatePresence>
        {autoPlan && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAutoPlan(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={SPRING}
              onClick={(e) => e.stopPropagation()}
              className="glass-modal flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px]"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b hairline-divider px-6 py-4">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent)]">
                    Auto-Plan Entire Shoot
                  </p>
                  <h3 className="text-[18px] font-semibold tracking-[-0.02em]">
                    Choose which sections to apply to your project
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAutoPlan(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Scrollable Section Previews */}
              <div className="flex-1 space-y-5 overflow-y-auto p-6">
                {/* 1. Logline, Scenes & Shot List */}
                <section
                  className={`rounded-[22px] border hairline-divider p-4 sm:p-5 transition-opacity ${
                    autoPlan.includeScenesShots
                      ? "bg-[var(--bg-subtle)]"
                      : "opacity-55"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setAutoPlan((prev) =>
                          prev
                            ? {
                                ...prev,
                                includeScenesShots: !prev.includeScenesShots,
                              }
                            : null
                        )
                      }
                      className="flex items-center gap-3 text-left"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          autoPlan.includeScenesShots
                            ? "border-transparent bg-[var(--accent)] text-white"
                            : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                        }`}
                      >
                        {autoPlan.includeScenesShots && (
                          <Check className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div>
                        <p className="flex items-center gap-1.5 text-[15px] font-semibold">
                          <Clapperboard className="h-4 w-4 text-[var(--accent)]" />
                          Logline, Scenes & Shot List
                        </p>
                        <p className="text-[12px] text-[var(--text-secondary)]">
                          {autoPlan.scenes.filter((s) => s.selected).length}{" "}
                          scenes ·{" "}
                          {autoPlan.shots.filter((s) => s.selected).length}{" "}
                          shots
                        </p>
                      </div>
                    </button>
                  </div>

                  {autoPlan.includeScenesShots && (
                    <div className="mt-4 space-y-3">
                      {autoPlan.logline && (
                        <div className="rounded-[14px] bg-[var(--bg-surface)] px-3.5 py-2.5 text-[13px]">
                          <span className="font-medium text-[var(--text-secondary)]">
                            Logline:{" "}
                          </span>
                          <span className="text-[var(--text-primary)]">
                            {autoPlan.logline}
                          </span>
                        </div>
                      )}

                      {autoPlan.scenes.map((sc, scIdx) => {
                        const sceneShots = autoPlan.shots
                          .map((sh, shIdx) => ({ sh, shIdx }))
                          .filter((item) => item.sh.sceneIndex === scIdx);
                        return (
                          <div
                            key={scIdx}
                            className={`rounded-[16px] bg-[var(--bg-surface)] p-3.5 transition-opacity ${
                              sc.selected ? "" : "opacity-50"
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setAutoPlan((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          scenes: prev.scenes.map((item, i) =>
                                            i === scIdx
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
                                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  sc.selected
                                    ? "border-transparent bg-[var(--accent)] text-white"
                                    : "border-[var(--border-hairline)]"
                                }`}
                              >
                                {sc.selected && (
                                  <Check className="h-2.5 w-2.5" />
                                )}
                              </button>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-baseline gap-2">
                                  <span className="text-[14px] font-semibold">
                                    {sc.title}
                                  </span>
                                  <span className="text-[12px] text-[var(--text-secondary)]">
                                    {sc.location || "Location"} · {sc.timeOfDay}
                                  </span>
                                </div>
                                {sc.notes && (
                                  <p className="mt-0.5 text-[12px] text-[var(--accent)]">
                                    {sc.notes}
                                  </p>
                                )}

                                {sceneShots.length > 0 && (
                                  <div className="mt-2.5 space-y-1 border-t hairline-divider pt-2.5">
                                    {sceneShots.map(({ sh, shIdx }) => (
                                      <button
                                        key={shIdx}
                                        type="button"
                                        onClick={() =>
                                          setAutoPlan((prev) =>
                                            prev
                                              ? {
                                                  ...prev,
                                                  shots: prev.shots.map(
                                                    (item, i) =>
                                                      i === shIdx
                                                        ? {
                                                            ...item,
                                                            selected:
                                                              !item.selected,
                                                          }
                                                        : item
                                                  ),
                                                }
                                              : null
                                          )
                                        }
                                        className={`flex w-full items-start gap-2 rounded-[10px] px-2 py-1.5 text-left text-[12.5px] transition-colors hover:bg-[var(--bg-subtle)] ${
                                          sh.selected
                                            ? ""
                                            : "opacity-45 line-through"
                                        }`}
                                      >
                                        <span
                                          className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                                            sh.selected
                                              ? "border-transparent bg-[var(--accent)] text-white"
                                              : "border-[var(--border-hairline)]"
                                          }`}
                                        >
                                          {sh.selected && (
                                            <Check className="h-2 w-2" />
                                          )}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                          <p className="font-medium text-[var(--text-primary)]">
                                            {sh.description}
                                          </p>
                                          <p className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                                            {sh.shotSize} · {sh.movement} ·{" "}
                                            {sh.lens} · {sh.durationSec}s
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
                  )}
                </section>

                {/* 2. Color Palette & Moodboard Look Direction */}
                <section
                  className={`rounded-[22px] border hairline-divider p-4 sm:p-5 transition-opacity ${
                    autoPlan.includeMoodboard
                      ? "bg-[var(--bg-subtle)]"
                      : "opacity-55"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setAutoPlan((prev) =>
                        prev
                          ? {
                              ...prev,
                              includeMoodboard: !prev.includeMoodboard,
                            }
                          : null
                      )
                    }
                    className="flex items-center gap-3 text-left"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        autoPlan.includeMoodboard
                          ? "border-transparent bg-[var(--accent)] text-white"
                          : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                      }`}
                    >
                      {autoPlan.includeMoodboard && (
                        <Check className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div>
                      <p className="flex items-center gap-1.5 text-[15px] font-semibold">
                        <Palette className="h-4 w-4 text-[var(--accent)]" />
                        Color Palette & Moodboard Direction
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {autoPlan.colorPalette.length} swatches ·{" "}
                        {autoPlan.moodIdeas.length} look notes
                        {autoPlan.targetLut ? ` · ${autoPlan.targetLut}` : ""}
                      </p>
                    </div>
                  </button>

                  {autoPlan.includeMoodboard && (
                    <div className="mt-4 space-y-3">
                      {autoPlan.colorPalette.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {autoPlan.colorPalette.map((sw, i) => (
                            <div
                              key={i}
                              className="flex items-center gap-2 rounded-full bg-[var(--bg-surface)] py-1 pl-1.5 pr-3 text-[12px]"
                            >
                              <span
                                className="h-5 w-5 rounded-full border border-black/10"
                                style={{ backgroundColor: sw.hex }}
                              />
                              <span className="font-medium">{sw.name}</span>
                              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                                {sw.hex}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {autoPlan.moodIdeas.length > 0 && (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {autoPlan.moodIdeas.map((m, i) => (
                            <div
                              key={i}
                              className="rounded-[14px] bg-[var(--bg-surface)] px-3.5 py-2.5 text-[12.5px]"
                            >
                              <span className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-[var(--accent)]">
                                {m.vibeTag}
                                {m.sceneIndex >= 0 &&
                                autoPlan.scenes[m.sceneIndex]
                                  ? ` · ${autoPlan.scenes[m.sceneIndex].title}`
                                  : ""}
                              </span>
                              <p className="mt-0.5 text-[var(--text-primary)]">
                                {m.caption}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* 3. Shoot Prep (Gear, Schedule, Crew, Locations) */}
                <section
                  className={`rounded-[22px] border hairline-divider p-4 sm:p-5 transition-opacity ${
                    autoPlan.includePrep ? "bg-[var(--bg-subtle)]" : "opacity-55"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setAutoPlan((prev) =>
                        prev ? { ...prev, includePrep: !prev.includePrep } : null
                      )
                    }
                    className="flex items-center gap-3 text-left"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        autoPlan.includePrep
                          ? "border-transparent bg-[var(--accent)] text-white"
                          : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                      }`}
                    >
                      {autoPlan.includePrep && (
                        <Check className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div>
                      <p className="flex items-center gap-1.5 text-[15px] font-semibold">
                        <ClipboardCheck className="h-4 w-4 text-[var(--accent)]" />
                        Shoot Prep (Gear, Call Sheet, Crew & Locations)
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {autoPlan.prepItems.length} checklist items
                      </p>
                    </div>
                  </button>

                  {autoPlan.includePrep && autoPlan.prepItems.length > 0 && (
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {autoPlan.prepItems.map((item, i) => (
                        <div
                          key={i}
                          className="rounded-[14px] bg-[var(--bg-surface)] px-3.5 py-2.5 text-[12.5px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-[var(--accent)]">
                              {item.category}
                            </span>
                            {item.timeSlot && (
                              <span className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                                {item.timeSlot}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                            {item.title}
                          </p>
                          {item.detail && (
                            <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                              {item.detail}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* 4. Starter Budget */}
                <section
                  className={`rounded-[22px] border hairline-divider p-4 sm:p-5 transition-opacity ${
                    autoPlan.includeBudget
                      ? "bg-[var(--bg-subtle)]"
                      : "opacity-55"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setAutoPlan((prev) =>
                        prev
                          ? { ...prev, includeBudget: !prev.includeBudget }
                          : null
                      )
                    }
                    className="flex items-center gap-3 text-left"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        autoPlan.includeBudget
                          ? "border-transparent bg-[var(--accent)] text-white"
                          : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                      }`}
                    >
                      {autoPlan.includeBudget && (
                        <Check className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div>
                      <p className="flex items-center gap-1.5 text-[15px] font-semibold">
                        <Wallet className="h-4 w-4 text-[var(--accent)]" />
                        Starter Budget
                      </p>
                      <p className="font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                        {autoPlan.budgetItems.length} line items · Cap $
                        {autoPlan.budgetCap.toLocaleString()}
                      </p>
                    </div>
                  </button>

                  {autoPlan.includeBudget &&
                    autoPlan.budgetItems.length > 0 && (
                      <div className="mt-4 space-y-1.5">
                        {autoPlan.budgetItems.map((item, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between gap-3 rounded-[12px] bg-[var(--bg-surface)] px-3.5 py-2 text-[12.5px]"
                          >
                            <div className="min-w-0">
                              <span className="font-medium text-[var(--text-primary)]">
                                {item.title}
                              </span>
                              <span className="ml-2 text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                                {item.category}
                              </span>
                              {item.notes && (
                                <p className="truncate text-[11.5px] text-[var(--text-secondary)]">
                                  {item.notes}
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 font-mono text-[12.5px] font-medium tabular-nums text-[var(--text-primary)]">
                              ${item.estimated.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                </section>
              </div>

              {/* Modal Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t hairline-divider px-6 py-4">
                <button
                  type="button"
                  onClick={() => setAutoPlan(null)}
                  className="rounded-full px-4 py-2 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  Cancel
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => applyAutoPlan("append", e)}
                    className="rounded-full bg-[var(--accent-soft)] px-4 py-2 text-[13px] font-medium text-[var(--accent)] hover:opacity-85"
                  >
                    Append to Shoot
                  </button>
                  <button
                    type="button"
                    onClick={(e) => applyAutoPlan("replace", e)}
                    className="rounded-full bg-[var(--anchor-bg)] px-5 py-2 text-[13px] font-medium text-[var(--anchor-text)] hover:opacity-90"
                  >
                    Replace & Fill Shoot
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen Teleprompter Modal */}
      <AnimatePresence>
        {teleprompterSource && (
          <TeleprompterModal
            project={{ ...project, fullScript: draftFullScript }}
            initialSource={teleprompterSource}
            onClose={() => setTeleprompterSource(null)}
          />
        )}
      </AnimatePresence>

      {/* AI Script Writer Modal */}
      <AnimatePresence>
        {showScriptWriter && (
          <AiScriptWriterModal
            projectTitle={project.title}
            cameraProfile={project.cameraProfile}
            onApplyScriptOnly={handleApplyGeneratedScriptOnly}
            onConfirmAndAutoGenerateAll={handleConfirmScriptAndAutoGen}
            onClose={() => setShowScriptWriter(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  MousePointer2,
  Pen,
  Highlighter,
  MoveUpRight,
  Square,
  Circle,
  Eraser,
  Undo2,
  Redo2,
  Trash2,
  Grid3X3,
  Layers,
  Sparkles,
  Loader2,
  FlipHorizontal2,
  Copy,
  Stamp,
  X,
  Check,
  AlertCircle,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Compass,
  Frame,
} from "lucide-react";
import {
  PlacedStamp,
  STAMP_TEMPLATES,
  StampCategory,
  StampId,
  drawStampOnCanvas,
} from "@/lib/storyboardStamps";

type Tool =
  | "select"
  | "pen"
  | "highlighter"
  | "arrow"
  | "rect"
  | "circle"
  | "eraser";
type AspectGuide = "16:9" | "2.39:1" | "9:16";

interface AiShape {
  type: "line" | "rect" | "ellipse" | "arrow" | "polyline" | "text";
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  points?: number[][];
  text?: string;
  stroke?: string;
  fill?: string;
  opacity?: number;
  lineWidth?: number;
  dashed?: boolean;
}

interface AiSketchResponse {
  error?: string;
  background?: "paper" | "day" | "golden" | "night" | "indoor";
  horizonY?: number;
  shapes?: AiShape[];
  stamps?: Array<{
    stampId: StampId;
    x: number;
    y: number;
    scale: number;
    flipX?: boolean;
  }>;
}

const SWATCHES = [
  { id: "ink", label: "Ink", color: "#141414" },
  { id: "white", label: "Chalk", color: "#FFFFFF" },
  { id: "motion", label: "Motion", color: "#D1493F" },
  { id: "light", label: "Lighting", color: "#4E6E8E" },
  { id: "subject", label: "Subject", color: "#C8953A" },
];

const CANVAS_W = 960;
const CANVAS_H = 540;

function StampThumbnail({ stampId }: { stampId: StampId }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawStampOnCanvas(ctx, {
      stampId,
      x: canvas.width / 2,
      y: canvas.height / 2 + 2,
      scale: 0.44,
      flipX: false,
      color: "#18181B",
    });
  }, [stampId]);

  return (
    <canvas
      ref={ref}
      width={72}
      height={72}
      className="h-11 w-11 shrink-0"
      aria-hidden="true"
    />
  );
}

export interface ShotSketchContext {
  description?: string;
  shotSize?: string;
  movement?: string;
  lens?: string;
  location?: string;
  timeOfDay?: string;
}

interface Props {
  initialDataUrl: string | null;
  prevStoryboardUrl?: string | null;
  shotLabel: string;
  shotContext?: ShotSketchContext;
  onSave: (dataUrl: string) => void;
  onClose: () => void;
}

export function StoryboardCanvas({
  initialDataUrl,
  prevStoryboardUrl = null,
  shotLabel,
  shotContext,
  onSave,
  onClose,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stampCanvasRef = useRef<HTMLCanvasElement>(null);
  const snapshotRef = useRef<ImageData | null>(null);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);
  const isDrawingRef = useRef(false);
  const draggingStampRef = useRef<{
    uid: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState("#141414");
  const [strokeSize, setStrokeSize] = useState(4);
  const [showThirds, setShowThirds] = useState(true);
  const [showOnionSkin, setShowOnionSkin] = useState(false);
  const [aspectGuide, setAspectGuide] = useState<AspectGuide>("16:9");
  const [history, setHistory] = useState<ImageData[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  // Studio Mode: Frame View vs Overhead Lighting & Camera Floor Plan
  const [studioMode, setStudioMode] = useState<"frame" | "floorplan">("frame");

  // Drag-and-drop Stamps state
  const [stampCategory, setStampCategory] = useState<StampCategory | "all">(
    "all"
  );
  const [placedStamps, setPlacedStamps] = useState<PlacedStamp[]>([]);
  const [selectedStampUid, setSelectedStampUid] = useState<string | null>(null);
  const [isDragOverCanvas, setIsDragOverCanvas] = useState(false);

  const switchStudioMode = (mode: "frame" | "floorplan") => {
    setStudioMode(mode);
    if (mode === "floorplan") {
      setStampCategory("floorplan");
    } else if (stampCategory === "floorplan") {
      setStampCategory("all");
    }
  };

  // AI Draw on Canvas state
  const defaultAiPrompt = [
    shotContext?.description,
    shotContext?.shotSize ? `(${shotContext.shotSize})` : "",
    shotContext?.location ? `at ${shotContext.location}` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const [aiPrompt, setAiPrompt] = useState(defaultAiPrompt);
  const [aiDrawing, setAiDrawing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const pushHistory = useCallback((ctx: CanvasRenderingContext2D) => {
    const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIdx + 1);
      const next = [...sliced, snap].slice(-25);
      setHistoryIdx(next.length - 1);
      return next;
    });
  }, [historyIdx]);

  // Initialize base canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FAFAF8";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    if (initialDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
        const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
        setHistory([snap]);
        setHistoryIdx(0);
      };
      img.src = initialDataUrl;
    } else {
      const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      setHistory([snap]);
      setHistoryIdx(0);
    }
  }, [initialDataUrl]);

  // Render live editable stamps onto the overlay canvas
  useEffect(() => {
    const overlay = stampCanvasRef.current;
    if (!overlay) return;
    const ctx = overlay.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    for (const st of placedStamps) {
      drawStampOnCanvas(ctx, st);
      if (st.uid === selectedStampUid) {
        const half = 52 * st.scale * 1.15;
        ctx.save();
        ctx.strokeStyle = "#2563EB";
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.strokeRect(st.x - half, st.y - half, half * 2, half * 2);
        ctx.setLineDash([]);
        // Corner anchor dots
        ctx.fillStyle = "#2563EB";
        const corners = [
          [st.x - half, st.y - half],
          [st.x + half, st.y - half],
          [st.x - half, st.y + half],
          [st.x + half, st.y + half],
        ];
        for (const [cx, cy] of corners) {
          ctx.beginPath();
          ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }, [placedStamps, selectedStampUid]);

  const handleUndo = useCallback(() => {
    if (historyIdx <= 0) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    const nextIdx = historyIdx - 1;
    ctx.putImageData(history[nextIdx], 0, 0);
    setHistoryIdx(nextIdx);
  }, [history, historyIdx]);

  const handleRedo = useCallback(() => {
    if (historyIdx >= history.length - 1) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    const nextIdx = historyIdx + 1;
    ctx.putImageData(history[nextIdx], 0, 0);
    setHistoryIdx(nextIdx);
  }, [history, historyIdx]);

  // Keyboard shortcuts (ignored while typing inside AI prompt input)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        selectedStampUid
      ) {
        e.preventDefault();
        setPlacedStamps((prev) =>
          prev.filter((st) => st.uid !== selectedStampUid)
        );
        setSelectedStampUid(null);
        return;
      }

      const k = e.key.toLowerCase();
      if (k === "v") setTool("select");
      else if (k === "b") setTool("pen");
      else if (k === "h") setTool("highlighter");
      else if (k === "a") setTool("arrow");
      else if (k === "r") setTool("rect");
      else if (k === "c") setTool("circle");
      else if (k === "e") setTool("eraser");
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo, selectedStampUid]);

  const getCoordsFromClient = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const drawArrow = (
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width = strokeSize
  ) => {
    const headLen = Math.max(14, width * 4);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle - Math.PI / 6),
      y2 - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle + Math.PI / 6),
      y2 - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.stroke();
  };

  const findHitStamp = (x: number, y: number): PlacedStamp | null => {
    for (let i = placedStamps.length - 1; i >= 0; i--) {
      const st = placedStamps[i];
      const radius = 56 * st.scale;
      if (Math.abs(x - st.x) <= radius && Math.abs(y - st.y) <= radius) {
        return st;
      }
    }
    return null;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    const pt = getCoordsFromClient(e.clientX, e.clientY);

    // Check stamp hit when using Select tool or clicking directly on an already selected stamp
    const hit = findHitStamp(pt.x, pt.y);
    if (
      hit &&
      (tool === "select" || hit.uid === selectedStampUid)
    ) {
      setSelectedStampUid(hit.uid);
      draggingStampRef.current = {
        uid: hit.uid,
        offsetX: pt.x - hit.x,
        offsetY: pt.y - hit.y,
      };
      return;
    }

    if (tool === "select") {
      setSelectedStampUid(null);
      return;
    }

    setSelectedStampUid(null);
    isDrawingRef.current = true;
    startPointRef.current = pt;

    if (tool === "arrow" || tool === "rect" || tool === "circle") {
      snapshotRef.current = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    } else {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCoordsFromClient(e.clientX, e.clientY);

    if (draggingStampRef.current) {
      const { uid, offsetX, offsetY } = draggingStampRef.current;
      const nx = Math.max(24, Math.min(CANVAS_W - 24, pt.x - offsetX));
      const ny = Math.max(24, Math.min(CANVAS_H - 24, pt.y - offsetY));
      setPlacedStamps((prev) =>
        prev.map((st) => (st.uid === uid ? { ...st, x: nx, y: ny } : st))
      );
      return;
    }

    if (!isDrawingRef.current || !startPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (tool === "pen" || tool === "highlighter" || tool === "eraser") {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (tool === "eraser") {
        ctx.strokeStyle = "#FAFAF8";
        ctx.lineWidth = strokeSize * 5;
        ctx.globalAlpha = 1;
      } else if (tool === "highlighter") {
        ctx.strokeStyle = color;
        ctx.lineWidth = strokeSize * 4.5;
        ctx.globalAlpha = 0.22;
      } else {
        ctx.strokeStyle = color;
        ctx.lineWidth = strokeSize;
        ctx.globalAlpha = 1;
      }
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.globalAlpha = 1;
    } else if (snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = strokeSize;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const sx = startPointRef.current.x;
      const sy = startPointRef.current.y;

      if (tool === "arrow") {
        drawArrow(ctx, sx, sy, pt.x, pt.y);
      } else if (tool === "rect") {
        ctx.strokeRect(sx, sy, pt.x - sx, pt.y - sy);
      } else if (tool === "circle") {
        const rx = Math.abs(pt.x - sx) / 2;
        const ry = Math.abs(pt.y - sy) / 2;
        const cx = (sx + pt.x) / 2;
        const cy = (sy + pt.y) / 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas) {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }

    if (draggingStampRef.current) {
      draggingStampRef.current = null;
      return;
    }

    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    startPointRef.current = null;
    snapshotRef.current = null;

    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    ctx.restore();
    pushHistory(ctx);
  };

  const addStampAt = (stampId: StampId, x?: number, y?: number) => {
    const template = STAMP_TEMPLATES.find((t) => t.id === stampId);
    if (!template) return;
    const offset = (placedStamps.length % 5) * 22 - 44;
    const next: PlacedStamp = {
      uid: `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      stampId,
      x: x ?? CANVAS_W / 2 + offset,
      y: y ?? CANVAS_H / 2 + offset * 0.5,
      scale: template.defaultScale,
      flipX: false,
      color: "#18181B",
    };
    setPlacedStamps((prev) => [...prev, next]);
    setSelectedStampUid(next.uid);
    setTool("select");
  };

  const handleCanvasDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverCanvas(false);
    const stampId = e.dataTransfer.getData("application/x-stamp-id") as StampId;
    if (!stampId) return;
    const pt = getCoordsFromClient(e.clientX, e.clientY);
    addStampAt(
      stampId,
      Math.max(40, Math.min(CANVAS_W - 40, pt.x)),
      Math.max(40, Math.min(CANVAS_H - 40, pt.y))
    );
  };

  const bakeSelectedOrAllStamps = (onlyUid?: string) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || placedStamps.length === 0) return;

    const toBake = onlyUid
      ? placedStamps.filter((s) => s.uid === onlyUid)
      : placedStamps;
    for (const st of toBake) {
      drawStampOnCanvas(ctx, st);
    }
    pushHistory(ctx);
    setPlacedStamps((prev) =>
      onlyUid ? prev.filter((s) => s.uid !== onlyUid) : []
    );
    if (!onlyUid || selectedStampUid === onlyUid) {
      setSelectedStampUid(null);
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#FAFAF8";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    setPlacedStamps([]);
    setSelectedStampUid(null);
    pushHistory(ctx);
  };

  const handleAiDraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const promptText = aiPrompt.trim();
    if (!promptText || aiDrawing) return;

    setAiDrawing(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/storyboard-sketch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: promptText,
          shotSize: shotContext?.shotSize,
          movement: shotContext?.movement,
          lens: shotContext?.lens,
          location: shotContext?.location,
          timeOfDay: shotContext?.timeOfDay,
        }),
      });
      const data = (await res.json()) as AiSketchResponse;
      if (!res.ok) {
        throw new Error(data.error || "Could not draw AI sketch.");
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!ctx) return;

      // 1. Background paper / subtle sky wash
      ctx.save();
      ctx.fillStyle = "#FAFAF8";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      const bg = data.background || "paper";
      const horizonY =
        typeof data.horizonY === "number" && data.horizonY > 40
          ? data.horizonY
          : 0;

      if (bg === "day") {
        const g = ctx.createLinearGradient(0, 0, 0, horizonY || CANVAS_H * 0.65);
        g.addColorStop(0, "rgba(186, 230, 253, 0.38)");
        g.addColorStop(1, "rgba(250, 250, 248, 0.05)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, CANVAS_W, horizonY || CANVAS_H * 0.65);
      } else if (bg === "golden") {
        const g = ctx.createLinearGradient(0, 0, 0, horizonY || CANVAS_H * 0.7);
        g.addColorStop(0, "rgba(253, 186, 116, 0.34)");
        g.addColorStop(1, "rgba(254, 243, 199, 0.14)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, CANVAS_W, horizonY || CANVAS_H * 0.7);
      } else if (bg === "night") {
        ctx.fillStyle = "rgba(30, 41, 59, 0.14)";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      } else if (bg === "indoor") {
        ctx.fillStyle = "rgba(229, 224, 216, 0.32)";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      if (horizonY > 40 && horizonY < CANVAS_H - 20) {
        ctx.strokeStyle = "rgba(78, 110, 142, 0.4)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        ctx.lineTo(CANVAS_W, horizonY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 2. Render AI vector sketch shapes
      for (const sh of data.shapes || []) {
        ctx.save();
        ctx.globalAlpha = sh.opacity ?? 1;
        ctx.strokeStyle = sh.stroke || "#18181B";
        ctx.lineWidth = sh.lineWidth ?? 3;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (sh.dashed) ctx.setLineDash([8, 6]);

        const x1 = sh.x1 ?? 0;
        const y1 = sh.y1 ?? 0;
        const x2 = sh.x2 ?? 100;
        const y2 = sh.y2 ?? 100;

        if (sh.type === "line") {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        } else if (sh.type === "rect") {
          const rx = Math.min(x1, x2);
          const ry = Math.min(y1, y2);
          const rw = Math.abs(x2 - x1);
          const rh = Math.abs(y2 - y1);
          if (sh.fill) {
            ctx.fillStyle = sh.fill;
            ctx.fillRect(rx, ry, rw, rh);
          }
          ctx.strokeRect(rx, ry, rw, rh);
        } else if (sh.type === "ellipse") {
          const cx = (x1 + x2) / 2;
          const cy = (y1 + y2) / 2;
          const rx = Math.max(2, Math.abs(x2 - x1) / 2);
          const ry = Math.max(2, Math.abs(y2 - y1) / 2);
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          if (sh.fill) {
            ctx.fillStyle = sh.fill;
            ctx.fill();
          }
          ctx.stroke();
        } else if (sh.type === "arrow") {
          drawArrow(ctx, x1, y1, x2, y2, sh.lineWidth ?? 4);
        } else if (sh.type === "polyline" && sh.points && sh.points.length >= 2) {
          ctx.beginPath();
          ctx.moveTo(sh.points[0][0], sh.points[0][1]);
          for (let i = 1; i < sh.points.length; i++) {
            ctx.lineTo(sh.points[i][0], sh.points[i][1]);
          }
          if (sh.fill) {
            ctx.closePath();
            ctx.fillStyle = sh.fill;
            ctx.fill();
          }
          ctx.stroke();
        } else if (sh.type === "text" && sh.text) {
          ctx.font = "600 15px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.fillStyle = sh.stroke || "#D1493F";
          ctx.fillText(sh.text, x1, y1);
        }

        ctx.restore();
      }
      ctx.restore();

      pushHistory(ctx);

      // 3. Place AI-suggested editable stamps so the user can move/scale/flip them
      const nextStamps: PlacedStamp[] = (data.stamps || []).map((st, idx) => ({
        uid: `ai_st_${Date.now()}_${idx}`,
        stampId: st.stampId,
        x: st.x,
        y: st.y,
        scale: st.scale,
        flipX: Boolean(st.flipX),
        color: "#18181B",
      }));
      setPlacedStamps(nextStamps);
      setSelectedStampUid(nextStamps[0]?.uid || null);
      if (nextStamps.length > 0) {
        setTool("select");
      }
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Failed to generate AI sketch."
      );
    } finally {
      setAiDrawing(false);
    }
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Composite any live stamps cleanly onto a temporary export canvas
    const out = document.createElement("canvas");
    out.width = CANVAS_W;
    out.height = CANVAS_H;
    const outCtx = out.getContext("2d");
    if (!outCtx) return;
    outCtx.drawImage(canvas, 0, 0);
    for (const st of placedStamps) {
      drawStampOnCanvas(outCtx, st);
    }
    const dataUrl = out.toDataURL("image/webp", 0.74);
    onSave(dataUrl);
  };

  const selectedStamp =
    placedStamps.find((s) => s.uid === selectedStampUid) || null;

  const updateSelectedStamp = (patch: Partial<PlacedStamp>) => {
    if (!selectedStampUid) return;
    setPlacedStamps((prev) =>
      prev.map((s) => (s.uid === selectedStampUid ? { ...s, ...patch } : s))
    );
  };

  const duplicateSelectedStamp = () => {
    if (!selectedStamp) return;
    const clone: PlacedStamp = {
      ...selectedStamp,
      uid: `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: Math.min(CANVAS_W - 40, selectedStamp.x + 36),
      y: Math.min(CANVAS_H - 40, selectedStamp.y + 20),
    };
    setPlacedStamps((prev) => [...prev, clone]);
    setSelectedStampUid(clone.uid);
  };

  const filteredTemplates =
    stampCategory === "all"
      ? STAMP_TEMPLATES
      : STAMP_TEMPLATES.filter((t) => t.category === stampCategory);

  const tools: { id: Tool; icon: React.ReactNode; label: string }[] = [
    {
      id: "select",
      icon: <MousePointer2 className="h-4 w-4" />,
      label: "Select / Move Stamps (V)",
    },
    { id: "pen", icon: <Pen className="h-4 w-4" />, label: "Pen (B)" },
    {
      id: "highlighter",
      icon: <Highlighter className="h-4 w-4" />,
      label: "Highlighter (H)",
    },
    {
      id: "arrow",
      icon: <MoveUpRight className="h-4 w-4" />,
      label: "Motion Arrow (A)",
    },
    { id: "rect", icon: <Square className="h-4 w-4" />, label: "Box (R)" },
    { id: "circle", icon: <Circle className="h-4 w-4" />, label: "Circle (C)" },
    { id: "eraser", icon: <Eraser className="h-4 w-4" />, label: "Eraser (E)" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-md sm:p-5"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ type: "spring", stiffness: 380, damping: 32 }}
        className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-[28px] border hairline-divider bg-[var(--bg-surface)] shadow-[var(--shadow-float)]"
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b hairline-divider px-5 py-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Storyboard Studio
              </p>
              <h3 className="truncate text-[15px] font-semibold tracking-[-0.01em]">
                {shotLabel}
              </h3>
            </div>

            {/* Frame View vs Overhead Floor Plan Switch */}
            <div className="inline-flex items-center rounded-full bg-[var(--bg-subtle)] p-0.5 text-[11.5px] font-medium">
              <button
                type="button"
                onClick={() => switchStudioMode("frame")}
                className={`flex items-center gap-1 rounded-full px-3 py-1 transition-colors whitespace-nowrap ${
                  studioMode === "frame"
                    ? "bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Frame className="h-3.5 w-3.5" />
                Frame
              </button>
              <button
                type="button"
                onClick={() => switchStudioMode("floorplan")}
                className={`flex items-center gap-1 rounded-full px-3 py-1 transition-colors whitespace-nowrap ${
                  studioMode === "floorplan"
                    ? "bg-[var(--bg-surface-solid)] text-[var(--accent)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                Floor Plan
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="h-4 w-4" />
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex h-9 items-center gap-1.5 rounded-full bg-[var(--anchor-bg)] px-4 text-[13px] font-medium text-[var(--anchor-text)] transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              <Check className="h-4 w-4" />
              Save Frame
            </button>
          </div>
        </div>

        {/* AI Draw on Canvas Prompt Strip */}
        <form
          onSubmit={handleAiDraw}
          className="flex flex-wrap items-center gap-2 border-b hairline-divider bg-[var(--bg-subtle)]/55 px-5 py-2.5"
        >
          <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Describe a frame for AI to draw on canvas (e.g., wide shot of capybara and actor at rooftop sunset, push in)..."
            className="min-w-[200px] flex-1 bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={aiDrawing || !aiPrompt.trim()}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-45 whitespace-nowrap"
          >
            {aiDrawing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {aiDrawing ? "Sketching..." : "AI Draw"}
          </button>
        </form>

        {aiError && (
          <div className="flex items-center justify-between gap-2 border-b hairline-divider bg-red-500/10 px-5 py-2 text-[12px] text-red-600 dark:text-red-400">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {aiError}
            </span>
            <button
              type="button"
              onClick={() => setAiError(null)}
              aria-label="Dismiss AI sketch error"
              className="rounded-full p-1 hover:bg-black/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Main Studio Body: Left Drag & Drop Template Tray + Right Canvas */}
        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[232px_1fr] lg:overflow-hidden">
          {/* Drag-and-Drop Stamp Templates Sidebar */}
          <aside className="flex shrink-0 flex-col border-b hairline-divider bg-[var(--bg-surface)] lg:border-b-0 lg:border-r lg:overflow-hidden">
            <div className="border-b hairline-divider px-3.5 py-2.5">
              <p className="text-[11px] font-semibold tracking-tight text-[var(--text-primary)]">
                Drag & Drop Templates
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Drag or tap to place onto frame
              </p>
              <div className="mt-2 flex items-center gap-0.5 rounded-full bg-[var(--bg-subtle)] p-0.5 text-[10.5px] font-medium">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "animals", label: "Cute" },
                    { id: "people", label: "People" },
                    { id: "props", label: "Props" },
                    { id: "floorplan", label: "Floor" },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setStampCategory(cat.id)}
                    className={`flex-1 rounded-full py-1 transition-colors ${
                      stampCategory === cat.id
                        ? "bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-sm"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-1.5 overflow-x-auto p-2.5 lg:grid lg:grid-cols-2 lg:overflow-x-visible lg:overflow-y-auto">
              {filteredTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("application/x-stamp-id", tpl.id);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => addStampAt(tpl.id)}
                  title={`Drag or tap to place ${tpl.label}`}
                  className="flex min-w-[76px] shrink-0 flex-col items-center justify-center rounded-[14px] bg-[var(--bg-subtle)] px-2 py-2 text-center transition-all hover:bg-[var(--accent-soft)] hover:ring-1 hover:ring-[var(--accent-border)] active:scale-95 cursor-grab active:cursor-grabbing lg:min-w-0"
                >
                  <StampThumbnail stampId={tpl.id} />
                  <span className="mt-0.5 line-clamp-1 text-[10.5px] font-medium text-[var(--text-primary)]">
                    {tpl.label}
                  </span>
                </button>
              ))}
            </div>
          </aside>

          {/* Canvas Viewport + Selected Stamp Floating Strip */}
          <div className="relative flex flex-col items-center justify-center overflow-hidden bg-[var(--bg-subtle)] p-3 sm:p-5">
            {/* Selected Stamp Quick Controls */}
            {selectedStamp && (
              <div className="mb-3 flex flex-wrap items-center justify-center gap-1.5 rounded-full border hairline-divider bg-[var(--bg-surface-solid)] px-3 py-1.5 text-[11.5px] shadow-sm">
                <span className="px-1 font-medium text-[var(--text-secondary)]">
                  Stamp:
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedStamp({
                      scale: Math.max(0.4, Number((selectedStamp.scale - 0.15).toFixed(2))),
                    })
                  }
                  aria-label="Shrink stamp"
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)]"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-10 text-center font-mono text-[11px] tabular-nums">
                  {Math.round(selectedStamp.scale * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedStamp({
                      scale: Math.min(2.8, Number((selectedStamp.scale + 0.15).toFixed(2))),
                    })
                  }
                  aria-label="Enlarge stamp"
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)]"
                >
                  <Plus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedStamp({
                      rotation: ((selectedStamp.rotation || 0) - 30 + 360) % 360,
                    })
                  }
                  title="Rotate left 30°"
                  aria-label="Rotate stamp left"
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)]"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedStamp({
                      rotation: ((selectedStamp.rotation || 0) + 30) % 360,
                    })
                  }
                  title="Rotate right 30°"
                  aria-label="Rotate stamp right"
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)]"
                >
                  <RotateCw className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedStamp({ flipX: !selectedStamp.flipX })
                  }
                  className="flex h-6 items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 font-medium hover:bg-[var(--accent-soft)]"
                >
                  <FlipHorizontal2 className="h-3 w-3" />
                  Flip
                </button>
                <button
                  type="button"
                  onClick={duplicateSelectedStamp}
                  className="flex h-6 items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 font-medium hover:bg-[var(--accent-soft)]"
                >
                  <Copy className="h-3 w-3" />
                  Clone
                </button>
                <button
                  type="button"
                  onClick={() => bakeSelectedOrAllStamps(selectedStamp.uid)}
                  title="Flatten stamp permanently onto sketch layer"
                  className="flex h-6 items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 font-medium text-[var(--accent)]"
                >
                  <Stamp className="h-3 w-3" />
                  Bake
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlacedStamps((prev) =>
                      prev.filter((s) => s.uid !== selectedStamp.uid)
                    );
                    setSelectedStampUid(null);
                  }}
                  aria-label="Delete selected stamp"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-red-500 hover:bg-red-500/15"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            )}

            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
                if (!isDragOverCanvas) setIsDragOverCanvas(true);
              }}
              onDragLeave={() => setIsDragOverCanvas(false)}
              onDrop={handleCanvasDrop}
              className={`relative w-full max-w-[880px] aspect-video overflow-hidden rounded-[18px] shadow-[var(--shadow-soft)] ring-2 transition-all ${
                isDragOverCanvas
                  ? "ring-[var(--accent)] scale-[1.005]"
                  : "ring-black/10"
              }`}
            >
              {/* Base Sketch Canvas */}
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                className={`h-full w-full touch-none bg-[#FAFAF8] ${
                  tool === "select" ? "cursor-move" : "cursor-crosshair"
                }`}
              />

              {/* Onion Skin Overlay (Previous Shot) */}
              {showOnionSkin && prevStoryboardUrl && (
                <img
                  src={prevStoryboardUrl}
                  alt="Previous shot onion skin"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-multiply"
                />
              )}

              {/* Live Editable Stamps Overlay Canvas */}
              <canvas
                ref={stampCanvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                className="pointer-events-none absolute inset-0 h-full w-full"
              />

              {/* Architectural Overhead Blueprint Grid (Floor Plan Mode) */}
              {studioMode === "floorplan" && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, rgba(37, 99, 235, 0.11) 1px, transparent 1px), linear-gradient(to bottom, rgba(37, 99, 235, 0.11) 1px, transparent 1px)",
                    backgroundSize: "40px 40px",
                  }}
                >
                  <span className="absolute left-3 top-2.5 rounded-md bg-blue-600/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-700">
                    Top-Down Blocking & Lighting Plan
                  </span>
                </div>
              )}

              {/* Rule of Thirds Overlay */}
              {studioMode === "frame" && showThirds && (
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute left-1/3 top-0 h-full w-px bg-black/12" />
                  <div className="absolute left-2/3 top-0 h-full w-px bg-black/12" />
                  <div className="absolute left-0 top-1/3 h-px w-full bg-black/12" />
                  <div className="absolute left-0 top-2/3 h-px w-full bg-black/12" />
                </div>
              )}

              {/* Aspect Ratio Guides */}
              {studioMode === "frame" && aspectGuide === "2.39:1" && (
                <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                  <div className="h-[12.5%] w-full bg-black/28" />
                  <div className="h-[12.5%] w-full bg-black/28" />
                </div>
              )}
              {studioMode === "frame" && aspectGuide === "9:16" && (
                <div className="pointer-events-none absolute inset-0 flex justify-between">
                  <div className="h-full w-[34%] bg-black/28" />
                  <div className="h-full w-[34%] bg-black/28" />
                </div>
              )}

              {/* Drop Hint Banner */}
              {isDragOverCanvas && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[var(--accent)]/10">
                  <span className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-[12px] font-semibold text-white shadow-md">
                    Drop template into frame
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t hairline-divider px-5 py-3">
          {/* Drawing Tools */}
          <div className="flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] p-1">
            {tools.map((t) => {
              const active = tool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  onClick={() => setTool(t.id)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    active
                      ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {t.icon}
                </button>
              );
            })}
          </div>

          {/* Swatches + Size */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              {SWATCHES.map((sw) => {
                const selected =
                  color === sw.color &&
                  tool !== "eraser" &&
                  tool !== "select";
                return (
                  <button
                    key={sw.id}
                    type="button"
                    title={sw.label}
                    onClick={() => {
                      setColor(sw.color);
                      if (tool === "eraser" || tool === "select") setTool("pen");
                    }}
                    className={`h-6 w-6 rounded-full border border-black/15 transition-transform ${
                      selected
                        ? "scale-115 ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-surface)]"
                        : ""
                    }`}
                    style={{ backgroundColor: sw.color }}
                  />
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              {[2, 4, 8].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setStrokeSize(sz)}
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                    strokeSize === sz
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <span
                    className="rounded-full bg-current"
                    style={{ width: sz + 3, height: sz + 3 }}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Guides, Onion Skin & Undo/Redo */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-full bg-[var(--bg-subtle)] p-1 text-[11px] font-medium">
              {(["16:9", "2.39:1", "9:16"] as AspectGuide[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setAspectGuide(g)}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    aspectGuide === g
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>

            {prevStoryboardUrl && (
              <button
                type="button"
                onClick={() => setShowOnionSkin((v) => !v)}
                title="Onion Skin: overlay previous shot faintly for continuity"
                className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors ${
                  showOnionSkin
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Onion
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowThirds((v) => !v)}
              title="Rule of thirds"
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                showThirds
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <Grid3X3 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleUndo}
              disabled={historyIdx <= 0}
              title="Undo (Ctrl/Cmd+Z)"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-35"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyIdx >= history.length - 1}
              title="Redo (Ctrl/Cmd+Shift+Z)"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-35"
            >
              <Redo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleClear}
              title="Clear canvas & stamps"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

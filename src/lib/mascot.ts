"use client";

import { useCallback, useEffect, useState } from "react";
import type { WorkspaceTab } from "./types";

// Single iconic studio companion: Capy
export type MascotAnimal = "capybara";
export type CapyMode = "roam" | "sleep" | "hidden";

export interface CapyAiActivity {
  active: boolean;
  label?: string;
}

export interface CapyCommand {
  type: "pet" | "yuzu" | "coffee" | "celebrate" | "summon";
  quote?: string;
}

export interface FlyTokenItem {
  targetTab: WorkspaceTab;
  label: string;
  count: number;
  kind: "scene" | "shot" | "palette" | "mood" | "prep" | "budget";
  accentHex?: string;
}

export interface FlyToTabsPayload {
  origin: { x: number; y: number };
  items: FlyTokenItem[];
}

export interface TabArrivalEvent {
  tab: WorkspaceTab;
  count: number;
  label: string;
}

const CAPY_MODE_KEY = "planfirst:capy-mode";
const CAPY_MODE_EVENT = "planfirst:capy-mode-change";
const CAPY_AI_EVENT = "planfirst:capy-ai-activity";
const CAPY_CMD_EVENT = "planfirst:capy-command";
const FLY_TABS_EVENT = "planfirst:fly-to-tabs";
const TAB_ARRIVAL_EVENT = "planfirst:tab-arrival";

function coerceCapyMode(raw: string | null): CapyMode {
  if (raw === "roam" || raw === "sleep" || raw === "hidden") return raw;
  return "roam";
}

export function getMascotName(_animal?: MascotAnimal): string {
  return "Capy";
}

export function loadCapyMode(): CapyMode {
  if (typeof window === "undefined") return "roam";
  try {
    return coerceCapyMode(window.localStorage.getItem(CAPY_MODE_KEY));
  } catch {
    return "roam";
  }
}

export function saveCapyMode(mode: CapyMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CAPY_MODE_KEY, mode);
    window.dispatchEvent(
      new CustomEvent<CapyMode>(CAPY_MODE_EVENT, { detail: mode })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function useCapyMode(): [CapyMode, (next: CapyMode) => void] {
  const [mode, setModeState] = useState<CapyMode>("roam");

  useEffect(() => {
    setModeState(loadCapyMode());
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<CapyMode>).detail;
      if (detail === "roam" || detail === "sleep" || detail === "hidden") {
        setModeState(detail);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === CAPY_MODE_KEY) {
        setModeState(coerceCapyMode(e.newValue));
      }
    };
    window.addEventListener(CAPY_MODE_EVENT, onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(CAPY_MODE_EVENT, onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setMode = useCallback((next: CapyMode) => {
    setModeState(next);
    saveCapyMode(next);
  }, []);

  return [mode, setMode];
}

// Backwards-compatible hook returning our single iconic Capybara
export function useMascotAnimal(): [MascotAnimal, (next: MascotAnimal) => void] {
  const noop = useCallback((_next: MascotAnimal) => {}, []);
  return ["capybara", noop];
}

// Global AI working state bridge (Script Studio & Auto-Plan -> Roaming Capy)
let activeAiCount = 0;
let lastAiLabel: string | undefined;

export function setCapyAiActivity(active: boolean, label?: string): void {
  if (typeof window === "undefined") return;
  if (active) {
    activeAiCount = Math.max(1, activeAiCount + 1);
    lastAiLabel = label || lastAiLabel || "Working on your shoot...";
  } else {
    activeAiCount = Math.max(0, activeAiCount - 1);
    if (activeAiCount === 0) lastAiLabel = undefined;
  }
  window.dispatchEvent(
    new CustomEvent<CapyAiActivity>(CAPY_AI_EVENT, {
      detail: {
        active: activeAiCount > 0,
        label: active ? label || lastAiLabel : lastAiLabel,
      },
    })
  );
}

export function updateCapyAiLabel(label: string): void {
  if (typeof window === "undefined") return;
  lastAiLabel = label;
  if (activeAiCount > 0) {
    window.dispatchEvent(
      new CustomEvent<CapyAiActivity>(CAPY_AI_EVENT, {
        detail: { active: true, label },
      })
    );
  }
}

export function subscribeCapyAiActivity(
  cb: (activity: CapyAiActivity) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => {
    cb((e as CustomEvent<CapyAiActivity>).detail);
  };
  window.addEventListener(CAPY_AI_EVENT, handler);
  return () => window.removeEventListener(CAPY_AI_EVENT, handler);
}

export function dispatchCapyCommand(cmd: CapyCommand): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<CapyCommand>(CAPY_CMD_EVENT, { detail: cmd }));
}

export function subscribeCapyCommands(
  cb: (cmd: CapyCommand) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => {
    cb((e as CustomEvent<CapyCommand>).detail);
  };
  window.addEventListener(CAPY_CMD_EVENT, handler);
  return () => window.removeEventListener(CAPY_CMD_EVENT, handler);
}

// Fly-to-Tabs choreography bus
export function dispatchFlyToTabs(payload: FlyToTabsPayload): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<FlyToTabsPayload>(FLY_TABS_EVENT, { detail: payload })
  );
}

export function subscribeFlyToTabs(
  cb: (payload: FlyToTabsPayload) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => {
    cb((e as CustomEvent<FlyToTabsPayload>).detail);
  };
  window.addEventListener(FLY_TABS_EVENT, handler);
  return () => window.removeEventListener(FLY_TABS_EVENT, handler);
}

export function dispatchTabArrival(event: TabArrivalEvent): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<TabArrivalEvent>(TAB_ARRIVAL_EVENT, { detail: event })
  );
}

export function subscribeTabArrivals(
  cb: (event: TabArrivalEvent) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => {
    cb((e as CustomEvent<TabArrivalEvent>).detail);
  };
  window.addEventListener(TAB_ARRIVAL_EVENT, handler);
  return () => window.removeEventListener(TAB_ARRIVAL_EVENT, handler);
}

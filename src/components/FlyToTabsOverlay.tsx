"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Clapperboard,
  ClipboardCheck,
  FileText,
  Palette,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  FlyTokenItem,
  dispatchTabArrival,
  subscribeFlyToTabs,
} from "@/lib/mascot";
import type { WorkspaceTab } from "@/lib/types";

interface ActiveFlight {
  id: string;
  targetTab: WorkspaceTab;
  label: string;
  count: number;
  kind: FlyTokenItem["kind"];
  accentHex?: string;
  startX: number;
  startY: number;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
  delay: number;
  isPrimaryForTab: boolean;
}

function findVisibleTargetRect(tab: WorkspaceTab): DOMRect | null {
  if (typeof document === "undefined") return null;
  const nodes = Array.from(
    document.querySelectorAll<HTMLElement>(`[data-fly-target="${tab}"]`)
  );
  for (const el of nodes) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return rect;
    }
  }
  return null;
}

function TokenIcon({ kind }: { kind: FlyTokenItem["kind"] }) {
  switch (kind) {
    case "scene":
      return <FileText className="h-3.5 w-3.5" />;
    case "shot":
      return <Clapperboard className="h-3.5 w-3.5" />;
    case "palette":
      return <Palette className="h-3.5 w-3.5" />;
    case "mood":
      return <Sparkles className="h-3.5 w-3.5" />;
    case "prep":
      return <ClipboardCheck className="h-3.5 w-3.5" />;
    case "budget":
      return <Wallet className="h-3.5 w-3.5" />;
  }
}

export function FlyToTabsOverlay() {
  const [flights, setFlights] = useState<ActiveFlight[]>([]);

  useEffect(() => {
    return subscribeFlyToTabs((payload) => {
      if (!payload.items.length) return;

      const reduced = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      if (reduced) {
        // Group totals per tab and fire immediate arrival pulses
        const byTab = new Map<WorkspaceTab, { count: number; label: string }>();
        for (const item of payload.items) {
          const prev = byTab.get(item.targetTab);
          byTab.set(item.targetTab, {
            count: (prev?.count || 0) + item.count,
            label: item.label,
          });
        }
        byTab.forEach((info, tab) => {
          dispatchTabArrival({ tab, count: info.count, label: info.label });
        });
        return;
      }

      const now = Date.now();
      const created: ActiveFlight[] = [];
      const seenTabs = new Set<WorkspaceTab>();

      payload.items.forEach((item, idx) => {
        const rect = findVisibleTargetRect(item.targetTab);
        const endX = rect ? rect.left + rect.width / 2 : 120;
        const endY = rect ? rect.top + rect.height / 2 : 140 + idx * 46;

        const startX = payload.origin.x + (idx - payload.items.length / 2) * 18;
        const startY = payload.origin.y;

        // Curved high-arc midpoint
        const midX = (startX + endX) / 2 + (idx % 2 === 0 ? -42 : 42);
        const midY = Math.min(startY, endY) - 68 - (idx % 3) * 18;

        const isPrimaryForTab = !seenTabs.has(item.targetTab);
        seenTabs.add(item.targetTab);

        created.push({
          id: `${now}-${idx}-${item.kind}`,
          targetTab: item.targetTab,
          label: item.label,
          count: item.count,
          kind: item.kind,
          accentHex: item.accentHex,
          startX,
          startY,
          midX,
          midY,
          endX,
          endY,
          delay: idx * 0.085,
          isPrimaryForTab,
        });
      });

      setFlights((prev) => [...prev, ...created]);
    });
  }, []);

  const handleArrival = (flight: ActiveFlight) => {
    dispatchTabArrival({
      tab: flight.targetTab,
      count: flight.count,
      label: flight.label,
    });
    setFlights((prev) => prev.filter((f) => f.id !== flight.id));
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[80] overflow-hidden"
    >
      <AnimatePresence>
        {flights.map((f) => (
          <motion.div
            key={f.id}
            initial={{
              x: f.startX - 58,
              y: f.startY - 18,
              scale: 0.72,
              opacity: 0,
              rotate: -6,
            }}
            animate={{
              x: [f.startX - 58, f.midX - 58, f.endX - 46],
              y: [f.startY - 18, f.midY - 18, f.endY - 16],
              scale: [0.85, 1.06, 0.52],
              opacity: [0, 1, 1, 0],
              rotate: [-4, 4, 0],
            }}
            transition={{
              duration: 0.82,
              delay: f.delay,
              times: [0, 0.45, 0.9, 1],
              ease: [0.22, 1, 0.36, 1],
            }}
            onAnimationComplete={() => handleArrival(f)}
            className="absolute left-0 top-0 flex items-center gap-2 rounded-full border border-white/40 bg-[var(--bg-surface-solid)] px-3 py-1.5 text-[12px] font-semibold text-[var(--text-primary)] shadow-[0_14px_34px_rgba(37,99,235,0.28)]"
          >
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full text-white shadow-sm"
              style={{
                backgroundColor: f.accentHex || "#2563EB",
              }}
            >
              <TokenIcon kind={f.kind} />
            </span>
            <span className="whitespace-nowrap font-mono text-[11.5px] tabular-nums">
              +{f.count} {f.label}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

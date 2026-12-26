"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sun, Moon, Repeat } from "lucide-react";
import { useMascotAnimal } from "@/lib/mascot";
import { CuteAnimalArt } from "./CuteAnimalArt";

const SPRING = { type: "spring" as const, stiffness: 360, damping: 26 };

export function CuteThemeIcon({ theme }: { theme: "light" | "dark" }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={theme}
        initial={{ rotate: -35, scale: 0.7, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        exit={{ rotate: 35, scale: 0.7, opacity: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="flex items-center justify-center"
      >
        {theme === "dark" ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4" />
        )}
      </motion.span>
    </AnimatePresence>
  );
}

export function CuteEmptyClappy({
  variant = "shoot",
}: {
  variant?: "shoot" | "shared" | "folder";
}) {
  const [animal] = useMascotAnimal();
  const nestBg =
    variant === "shared"
      ? "bg-indigo-500/10"
      : variant === "folder"
        ? "bg-emerald-500/10"
        : "bg-amber-500/10";

  return (
    <div
      className={`relative mb-3 flex h-20 w-20 items-center justify-center rounded-full ${nestBg}`}
    >
      <CuteAnimalArt
        animal={animal}
        mood="idle"
        className="h-16 w-16 drop-shadow-sm"
      />
    </div>
  );
}

export function AppLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <motion.div
      whileHover={{ scale: 1.07, rotate: -3 }}
      whileTap={{ scale: 0.94 }}
      transition={SPRING}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-[26%] shadow-[0_6px_16px_rgba(37,99,235,0.28)] ring-1 ring-white/30 ${className}`}
    >
      <img
        src="/icon-192.png"
        alt="IDK Yet Maybe We Plan First icon"
        className="h-full w-full scale-[1.06] object-cover"
      />
    </motion.div>
  );
}

const CAPY_CHEERS = [
  "Stay chill, let's roll.",
  "Frame looks crisp.",
  "Don't forget audio!",
  "Golden hour ready.",
  "Yuzu vibes on set.",
];

const CAT_CHEERS = [
  "Purr-fect framing.",
  "Lights, camera, nap!",
  "Don't forget audio!",
  "Golden hour ready.",
  "Pawsitively rolling.",
];

export function CuteSlateBuddy({
  progress = 0,
  compact = false,
}: {
  progress?: number;
  compact?: boolean;
}) {
  const [animal, setAnimal] = useMascotAnimal();
  const [happy, setHappy] = useState(false);
  const [cheerIdx, setCheerIdx] = useState(-1);

  const isWrap = progress >= 100;
  const cheers = animal === "cat" ? CAT_CHEERS : CAPY_CHEERS;
  const buddyName = animal === "cat" ? "Mochi" : "Capy";

  const statusLine =
    cheerIdx >= 0
      ? cheers[cheerIdx % cheers.length]
      : isWrap
        ? "That's a wrap!"
        : progress >= 50
          ? "Halfway there!"
          : progress > 0
            ? "Rolling nicely!"
            : "Tap me for luck";

  const handleTap = () => {
    setHappy(true);
    setCheerIdx((prev) => (prev + 1) % cheers.length);
    setTimeout(() => setHappy(false), 480);
  };

  const handleToggleAnimal = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = animal === "capybara" ? "cat" : "capybara";
    setAnimal(next);
    setCheerIdx(-1);
    setHappy(true);
    setTimeout(() => setHappy(false), 420);
  };

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={SPRING}
      className={`group flex w-full items-center gap-2 rounded-[20px] bg-[var(--bg-subtle)] transition-colors hover:bg-[var(--accent-soft)] ${
        compact ? "px-2.5 py-2" : "px-3 py-2.5"
      }`}
    >
      <button
        type="button"
        onClick={handleTap}
        className="flex min-w-0 flex-1 items-center gap-2.5 text-left active:scale-[0.98] transition-transform"
      >
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={animal}
              initial={{ scale: 0.8, opacity: 0, rotate: -6 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.8, opacity: 0, rotate: 6 }}
              transition={{ duration: 0.18 }}
              className="flex h-11 w-11 items-center justify-center"
            >
              <CuteAnimalArt
                animal={animal}
                mood={isWrap || happy ? "happy" : "idle"}
                className="h-11 w-11"
              />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
            {buddyName}
          </p>
          <p className="truncate text-[11px] text-[var(--text-secondary)] group-hover:text-[var(--accent)]">
            {statusLine}
          </p>
        </div>
      </button>

      <button
        type="button"
        onClick={handleToggleAnimal}
        title={
          animal === "capybara"
            ? "Switch buddy to Cat (Mochi)"
            : "Switch buddy to Capybara (Capy)"
        }
        aria-label={
          animal === "capybara"
            ? "Switch mascot to Cat"
            : "Switch mascot to Capybara"
        }
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] opacity-70 transition-all hover:bg-[var(--bg-surface-solid)] hover:text-[var(--text-primary)] hover:opacity-100"
      >
        <Repeat className="h-3.5 w-3.5" />
      </button>
    </motion.div>
  );
}

export function FolderShootCard({
  title,
  shareCode,
  sceneCount,
  filmedCount,
  totalShots,
  cameraProfile,
  index = 0,
  isShared = false,
  folderNames = [],
  onClick,
  onDelete,
  deleteLabel = "Delete",
  onAssignFolder,
}: {
  title: string;
  shareCode: string;
  sceneCount: number;
  filmedCount: number;
  totalShots: number;
  cameraProfile: string;
  index?: number;
  isShared?: boolean;
  folderNames?: string[];
  onClick: () => void;
  onDelete?: (e: React.MouseEvent) => void;
  deleteLabel?: string;
  onAssignFolder?: (e: React.MouseEvent) => void;
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const progress =
    totalShots > 0 ? Math.round((filmedCount / totalShots) * 100) : 0;

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onDelete) return;
    if (deleteLabel === "Remove") {
      onDelete(e);
      return;
    }
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      setTimeout(() => setConfirmingDelete(false), 2600);
      return;
    }
    setConfirmingDelete(false);
    onDelete(e);
  };

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.16 } }}
      transition={{
        layout: { type: "spring", stiffness: 360, damping: 32 },
        opacity: { duration: 0.2, delay: Math.min(index * 0.04, 0.2) },
        y: { type: "spring", stiffness: 380, damping: 30, delay: Math.min(index * 0.04, 0.2) },
      }}
      whileHover={{ y: -5 }}
      whileTap={{ scale: 0.985 }}
      onClick={onClick}
      className="group relative cursor-pointer pt-5"
    >
      {/* Back Folder Tab */}
      <div className="absolute left-4 top-2 h-7 w-24 rounded-t-[14px] border border-b-0 border-[var(--border-hairline)] bg-[var(--bg-subtle)] transition-colors duration-200 group-hover:border-[#60A5FA]/40 group-hover:bg-[#3B82F6]/25" />

      {/* Back Peeking Paper Sheet (fans slightly left on hover) */}
      <div className="pointer-events-none absolute left-7 right-7 top-4 h-11 rounded-t-[14px] border border-black/5 bg-white/70 shadow-sm transition-transform duration-200 ease-out group-hover:-translate-y-2.5 group-hover:-rotate-2 dark:border-white/10 dark:bg-white/10" />

      {/* Front Peeking Paper / Script Preview Card (fans slightly right on hover) */}
      <div className="pointer-events-none absolute left-5 right-5 top-3.5 h-12 rounded-t-[14px] border border-black/5 bg-white/90 px-3.5 pt-2 shadow-sm transition-transform duration-200 ease-out group-hover:-translate-y-2.5 group-hover:rotate-1 dark:border-white/10 dark:bg-[#232329]/95">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-10 rounded-full bg-slate-300/80 dark:bg-white/25" />
            <span className="h-1.5 w-6 rounded-full bg-blue-400/65" />
          </div>
          <div className="flex items-center gap-1 opacity-45">
            <span className="h-1 w-1 rounded-full bg-slate-400 dark:bg-white/50" />
            <span className="h-1 w-1 rounded-full bg-slate-400 dark:bg-white/50" />
            <span className="h-1 w-1 rounded-full bg-slate-400 dark:bg-white/50" />
          </div>
        </div>
        <div className="mt-1.5 h-1.5 w-2/3 rounded-full bg-slate-200/80 dark:bg-white/15" />
      </div>

      {/* Main Frosted Folder Body */}
      <div className="relative overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 pt-5 shadow-[var(--shadow-soft)] backdrop-blur-2xl transition-all duration-200 group-hover:border-[#60A5FA]/55 group-hover:bg-gradient-to-br group-hover:from-[#60A5FA] group-hover:to-[#2563EB] group-hover:text-white group-hover:shadow-[0_20px_42px_rgba(37,99,235,0.28)]">
        {/* Top Row: Clean Unboxed Metadata + Actions */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors group-hover:text-white/85">
            <span className="font-mono font-semibold tracking-wide text-[var(--accent)] transition-colors group-hover:text-white">
              {shareCode}
            </span>
            {isShared && (
              <>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">Shared</span>
              </>
            )}
            {folderNames.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{folderNames[0]}</span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {onAssignFolder && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAssignFolder(e);
                }}
                aria-label="Organize into folder"
                title="Add to folder"
                className="rounded-full px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] opacity-80 transition-all hover:bg-black/15 sm:opacity-0 group-hover:text-white/95 group-hover:opacity-100 whitespace-nowrap"
              >
                Folder
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={handleDeleteClick}
                aria-label={
                  confirmingDelete ? "Confirm delete project" : `${deleteLabel} project`
                }
                className={`rounded-full px-2 py-1 text-[11px] font-medium transition-all whitespace-nowrap ${
                  confirmingDelete
                    ? "bg-red-500 text-white opacity-100"
                    : "text-[var(--text-secondary)] opacity-80 hover:bg-black/15 sm:opacity-0 group-hover:text-white/90 group-hover:opacity-100"
                }`}
              >
                {confirmingDelete ? "Confirm?" : deleteLabel}
              </button>
            )}
          </div>
        </div>

        {/* Title & Metadata */}
        <h3 className="mt-3.5 line-clamp-1 text-[17px] font-semibold tracking-[-0.015em]">
          {title}
        </h3>
        <p className="mt-1 line-clamp-1 text-[12px] tabular-nums text-[var(--text-secondary)] transition-colors group-hover:text-white/80">
          {sceneCount} {sceneCount === 1 ? "scene" : "scenes"} · {filmedCount}/
          {totalShots} shots · {cameraProfile || "Custom camera"}
        </p>

        {/* Mini Progress Bar */}
        <div className="mt-5 flex items-center gap-2.5">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)] group-hover:bg-white/25">
            <motion.div
              className="h-full rounded-full bg-[var(--accent)] group-hover:bg-white"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <span className="font-mono text-[11px] font-medium tabular-nums text-[var(--text-secondary)] group-hover:text-white/90">
            {progress >= 100 && totalShots > 0 ? "Wrap!" : `${progress}%`}
          </span>
        </div>
      </div>
    </motion.div>
  );
}

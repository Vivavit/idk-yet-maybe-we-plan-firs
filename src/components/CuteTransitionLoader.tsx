"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useMascotAnimal } from "@/lib/mascot";
import { CuteAnimalArt } from "./CuteAnimalArt";

const SHOOT_LINES = [
  "Setting up your scenes...",
  "Checking the lens & light...",
  "Prepping your shot list...",
  "Rolling camera & sound...",
];

const FOLDER_LINES = [
  "Opening production folder...",
  "Gathering your shoots...",
  "Syncing crew updates...",
];

interface Props {
  title?: string;
  subtitle?: string;
  kind?: "shoot" | "folder";
  overlay?: boolean;
}

export function CuteTransitionLoader({
  title,
  subtitle,
  kind = "shoot",
  overlay = false,
}: Props) {
  const [animal] = useMascotAnimal();
  const lines = kind === "folder" ? FOLDER_LINES : SHOOT_LINES;
  const [lineIdx, setLineIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setLineIdx((prev) => (prev + 1) % lines.length);
    }, 1100);
    return () => clearInterval(id);
  }, [lines.length]);

  const wrapperClass = overlay
    ? "fixed inset-0 z-[70] flex items-center justify-center bg-[var(--bg-canvas)]/80 p-6 backdrop-blur-xl"
    : "flex min-h-screen items-center justify-center p-6";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{
        opacity: 0,
        transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
      }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={wrapperClass}
      role="status"
      aria-live="polite"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: -8 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        className="glass-modal relative flex w-full max-w-[330px] flex-col items-center overflow-hidden rounded-[32px] px-7 py-8 text-center"
      >
        {/* Warm cozy ambient glow behind our animal buddy */}
        <motion.div
          aria-hidden="true"
          animate={{ scale: [1, 1.12, 1], opacity: [0.22, 0.36, 0.22] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -top-8 h-36 w-36 rounded-full bg-[#F59E0B]/28 blur-2xl"
        />

        {/* Animated Cute Capybara / Cat */}
        <div className="relative flex h-24 w-24 items-center justify-center">
          <motion.svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="absolute -left-1 top-2 h-3.5 w-3.5 text-[#F59E0B]"
            animate={{
              y: [0, -5, 0],
              rotate: [0, 16, 0],
              opacity: [0.45, 0.95, 0.45],
            }}
            transition={{ duration: 1.9, repeat: Infinity, ease: "easeInOut" }}
          >
            <path
              d="M8 1L9.6 6.4L15 8L9.6 9.6L8 15L6.4 9.6L1 8L6.4 6.4L8 1Z"
              fill="currentColor"
            />
          </motion.svg>
          <motion.svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="absolute -right-1 top-4 h-3 w-3 text-[#60A5FA]"
            animate={{
              y: [0, -4, 0],
              rotate: [0, -18, 0],
              opacity: [0.45, 0.95, 0.45],
            }}
            transition={{
              duration: 2.1,
              repeat: Infinity,
              delay: 0.35,
              ease: "easeInOut",
            }}
          >
            <path
              d="M8 1L9.6 6.4L15 8L9.6 9.6L8 15L6.4 9.6L1 8L6.4 6.4L8 1Z"
              fill="currentColor"
            />
          </motion.svg>

          <CuteAnimalArt
            animal={animal}
            mood="loading"
            className="h-24 w-24 drop-shadow-[0_10px_18px_rgba(146,96,52,0.18)]"
          />
        </div>

        {/* Title & Friendly Status Line */}
        <h2 className="mt-2 line-clamp-1 text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
          {title || (kind === "folder" ? "Opening Folder" : "Opening Shoot")}
        </h2>
        <motion.p
          key={subtitle || lineIdx}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="mt-1 text-[12.5px] text-[var(--text-secondary)]"
        >
          {subtitle || lines[lineIdx]}
        </motion.p>

        {/* Smooth Sliding Progress Bar */}
        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)] p-0.5">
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
      </motion.div>
    </motion.div>
  );
}

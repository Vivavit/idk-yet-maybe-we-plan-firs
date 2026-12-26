"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";

const SHOOT_LINES = [
  "Clapping the slate...",
  "Rolling camera & sound...",
  "Setting up your scenes...",
  "Prepping your shot list...",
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
      exit={{ opacity: 0, transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] } }}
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
        {/* Subtle floating soft ambient circles behind mascot */}
        <motion.div
          aria-hidden="true"
          animate={{ scale: [1, 1.12, 1], opacity: [0.22, 0.35, 0.22] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -top-10 h-36 w-36 rounded-full bg-[#60A5FA]/35 blur-2xl"
        />

        {/* Animated Cute Clappy Clapperboard */}
        <div className="relative flex h-24 w-24 items-center justify-center">
          {/* Tiny floating sparkle stars */}
          <motion.svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="absolute -left-1 top-2 h-4 w-4 text-[#60A5FA]"
            animate={{ y: [0, -5, 0], rotate: [0, 18, 0], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          >
            <path
              d="M8 1L9.6 6.4L15 8L9.6 9.6L8 15L6.4 9.6L1 8L6.4 6.4L8 1Z"
              fill="currentColor"
            />
          </motion.svg>
          <motion.svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="absolute -right-1 top-4 h-3 w-3 text-[#F59E0B]"
            animate={{ y: [0, -4, 0], rotate: [0, -20, 0], opacity: [0.45, 0.95, 0.45] }}
            transition={{
              duration: 2.1,
              repeat: Infinity,
              delay: 0.4,
              ease: "easeInOut",
            }}
          >
            <path
              d="M8 1L9.6 6.4L15 8L9.6 9.6L8 15L6.4 9.6L1 8L6.4 6.4L8 1Z"
              fill="currentColor"
            />
          </motion.svg>

          <motion.div
            animate={{ y: [0, -6, 0], rotate: [0, -2.5, 2.5, 0] }}
            transition={{
              duration: 1.35,
              repeat: Infinity,
              ease: [0.45, 0, 0.55, 1],
            }}
          >
            <svg viewBox="0 0 64 64" fill="none" className="h-20 w-20 drop-shadow-[0_10px_18px_rgba(37,99,235,0.25)]">
              {/* Clapperboard Hinged Top — snaps shut & opens smoothly */}
              <motion.g
                style={{ originX: "12px", originY: "25px" }}
                animate={{ rotate: [-20, 0, -20] }}
                transition={{
                  duration: 1.15,
                  repeat: Infinity,
                  times: [0, 0.35, 1],
                  ease: [0.34, 1.56, 0.64, 1],
                }}
              >
                <rect
                  x="10"
                  y="14"
                  width="44"
                  height="9.5"
                  rx="4.2"
                  fill="currentColor"
                  className="text-[var(--text-primary)]"
                />
                <path
                  d="M19 14.5L24 23M30.5 14.5L35.5 23M42 14.5L47 23"
                  stroke="white"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeOpacity="0.9"
                />
              </motion.g>

              {/* Rounded Frosted Body */}
              <rect
                x="10"
                y="24.5"
                width="44"
                height="30.5"
                rx="10"
                fill="url(#clappyLoaderGrad)"
              />
              {/* Glossy top sheen */}
              <rect
                x="14.5"
                y="27.5"
                width="35"
                height="5.5"
                rx="2.75"
                fill="white"
                fillOpacity="0.22"
              />

              {/* Happy Squinting Eyes */}
              <path
                d="M22 40C23.2 37.4 26.8 37.4 28 40"
                stroke="white"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M36 40C37.2 37.4 40.8 37.4 42 40"
                stroke="white"
                strokeWidth="3"
                strokeLinecap="round"
              />

              {/* Rosy Cheeks */}
              <circle cx="19" cy="43.5" r="2.7" fill="#FBCFE8" fillOpacity="0.72" />
              <circle cx="45" cy="43.5" r="2.7" fill="#FBCFE8" fillOpacity="0.72" />

              {/* Happy Little Smile */}
              <path
                d="M29 44.5C30.8 46.6 33.2 46.6 35 44.5"
                stroke="white"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              <defs>
                <linearGradient
                  id="clappyLoaderGrad"
                  x1="10"
                  y1="24.5"
                  x2="54"
                  y2="55"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor="#60A5FA" />
                  <stop offset="1" stopColor="#2563EB" />
                </linearGradient>
              </defs>
            </svg>
          </motion.div>
        </div>

        {/* Title & Friendly Status Line */}
        <h2 className="mt-3 line-clamp-1 text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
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

        {/* Cute Filmstrip Sliding Progress Bar */}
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

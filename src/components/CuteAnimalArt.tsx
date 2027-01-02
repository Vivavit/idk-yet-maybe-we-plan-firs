"use client";

import React, { useId } from "react";
import { motion } from "framer-motion";
import { MascotAnimal } from "@/lib/mascot";

export type MascotMood =
  | "idle"
  | "walk"
  | "happy"
  | "loading"
  | "working"
  | "sleep"
  | "drag"
  | "yuzu"
  | "coffee";

interface CuteAnimalArtProps {
  animal?: MascotAnimal;
  mood?: MascotMood;
  facing?: "left" | "right";
  framed?: boolean;
  className?: string;
}

/**
 * Hand-crafted Cozy Ghibli-style Illustrated Capybara ("Capy").
 * Warm storybook watercolor gradients, soft dark-umber ink outlines (#442D1E),
 * articulated walking paws, balanced golden yuzu, studio coffee & director gear.
 */
export function CuteAnimalArt({
  mood = "idle",
  facing = "right",
  framed = false,
  className = "h-20 w-20",
}: CuteAnimalArtProps) {
  const uid = useId().replace(/:/g, "");
  const isWalk = mood === "walk";
  const isHappy = mood === "happy";
  const isLoading = mood === "loading";
  const isWorking = mood === "working";
  const isSleep = mood === "sleep";
  const isDrag = mood === "drag";
  const isYuzu = mood === "yuzu";
  const isCoffee = mood === "coffee";

  const bodyMotion = isDrag
    ? { y: [0, -3, 0], rotate: [-3.5, 3.5, -3.5] }
    : isWalk
      ? { y: [0, -3.2, 0, -2.6, 0], rotate: [-1.2, 1.4, -1.2] }
      : isWorking
        ? { y: [0, -2, 0] }
        : isHappy || isYuzu
          ? { y: [0, -5, 0], scale: [1, 1.05, 1] }
          : isSleep
            ? { scaleY: [1, 1.03, 1], scaleX: [1, 0.985, 1] }
            : isLoading
              ? { y: [0, -3.5, 0], rotate: [-1.5, 1.5, -1.5] }
              : { y: [0, -1.5, 0] };

  const bodyTransition = isDrag
    ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" as const }
    : isWalk
      ? { duration: 0.62, repeat: Infinity, ease: "easeInOut" as const }
      : isWorking
        ? { duration: 0.9, repeat: Infinity, ease: "easeInOut" as const }
        : isHappy || isYuzu
          ? { duration: 0.55, repeat: Infinity, repeatDelay: 0.25, ease: [0.22, 1, 0.36, 1] as const }
          : isSleep
            ? { duration: 3.4, repeat: Infinity, ease: "easeInOut" as const }
            : { duration: 3.2, repeat: Infinity, ease: "easeInOut" as const };

  return (
    <motion.div
      animate={bodyMotion}
      transition={bodyTransition}
      className={`relative shrink-0 select-none ${className}`}
      style={{ transformOrigin: "50% 80%" }}
    >
      {/* Soft warm Ghibli sunbeam halo when actively working */}
      {isWorking && (
        <motion.span
          aria-hidden="true"
          animate={{ scale: [0.94, 1.1, 0.94], opacity: [0.3, 0.62, 0.3] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -inset-1.5 rounded-full bg-gradient-to-tr from-amber-300/35 via-sky-300/25 to-emerald-300/30 blur-md"
        />
      )}

      <div
        className="h-full w-full transition-transform duration-200 ease-out"
        style={{
          transform: facing === "left" ? "scaleX(-1)" : "scaleX(1)",
        }}
      >
        <svg
          viewBox="0 0 140 128"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Capy the cozy Ghibli-style studio capybara"
          className="h-full w-full overflow-visible"
        >
          <defs>
            {/* Warm watercolor meadow backdrop (used only when framed=true) */}
            <radialGradient id={`bg-${uid}`} cx="45%" cy="35%" r="68%">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="62%" stopColor="#FDECC8" />
              <stop offset="100%" stopColor="#F6D59B" />
            </radialGradient>

            {/* Storybook chestnut & oat fur gradients */}
            <linearGradient id={`furMain-${uid}`} x1="70" y1="30" x2="74" y2="108" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D6A06E" />
              <stop offset="48%" stopColor="#BD8250" />
              <stop offset="100%" stopColor="#9A6136" />
            </linearGradient>

            <linearGradient id={`furBelly-${uid}`} x1="54" y1="68" x2="64" y2="104" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E9C79E" />
              <stop offset="100%" stopColor="#CFA072" />
            </linearGradient>

            <linearGradient id={`furHead-${uid}`} x1="92" y1="24" x2="102" y2="76" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#DFAD7B" />
              <stop offset="58%" stopColor="#C18653" />
              <stop offset="100%" stopColor="#A46A3D" />
            </linearGradient>

            <linearGradient id={`snout-${uid}`} x1="112" y1="44" x2="112" y2="72" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8E562E" />
              <stop offset="100%" stopColor="#6B3D1F" />
            </linearGradient>

            <linearGradient id={`yuzu-${uid}`} x1="88" y1="12" x2="104" y2="31" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE566" />
              <stop offset="55%" stopColor="#F5A623" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>

            <linearGradient id={`scarf-${uid}`} x1="68" y1="60" x2="100" y2="82" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7BB274" />
              <stop offset="100%" stopColor="#4F8251" />
            </linearGradient>

            <linearGradient id={`laptopGlow-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#60A5FA" />
            </linearGradient>
          </defs>

          {/* Optional framed watercolor medallion */}
          {framed && (
            <g>
              <circle
                cx="70"
                cy="66"
                r="57"
                fill={`url(#bg-${uid})`}
                stroke="#E5C89B"
                strokeWidth="2"
              />
              {/* Soft Ghibli sunlit cloud wisps */}
              <ellipse cx="42" cy="36" rx="18" ry="8" fill="#FFFFFF" fillOpacity="0.55" />
              <ellipse cx="102" cy="40" rx="12" ry="5.5" fill="#FFFFFF" fillOpacity="0.45" />
            </g>
          )}

          {/* Ground contact shadow (fades when picked up/dragged) */}
          <motion.ellipse
            cx="68"
            cy="108"
            rx={isSleep ? 42 : 38}
            ry={isSleep ? 7.5 : 6.5}
            fill="#442D1E"
            animate={{
              opacity: isDrag ? 0.08 : isWalk ? [0.16, 0.11, 0.16] : 0.18,
              scaleX: isDrag ? 0.72 : isWalk ? [1, 0.92, 1] : 1,
            }}
            transition={{ duration: 0.62, repeat: isWalk ? Infinity : 0 }}
            style={{ originX: "68px", originY: "108px" }}
          />

          {isSleep ? (
            /* ================= COZY SLEEPING CINNAMON LOAF POSE ================= */
            <g>
              {/* Curled plump body */}
              <path
                d="M24 94C22 72 38 56 68 56C97 56 116 69 116 90C116 102 103 107 69 107C38 107 25 103 24 94Z"
                fill={`url(#furMain-${uid})`}
                stroke="#442D1E"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Soft warm back highlight */}
              <path
                d="M42 66C55 61 76 61 88 66"
                stroke="#F2D4AD"
                strokeOpacity="0.65"
                strokeWidth="4"
                strokeLinecap="round"
              />
              {/* Tucked warm sage scarf */}
              <path
                d="M74 63C85 69 89 82 84 96C80 99 73 99 70 95C74 84 72 72 67 65Z"
                fill={`url(#scarf-${uid})`}
                stroke="#442D1E"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {/* Resting head tucked into paws */}
              <path
                d="M76 74C78 60 92 56 106 60C118 63 123 73 121 85C119 95 108 100 94 100C81 100 75 89 76 74Z"
                fill={`url(#furHead-${uid})`}
                stroke="#442D1E"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              {/* Snout */}
              <path
                d="M107 72C116 72 122 77 121 85C120 92 113 95 105 93C99 91 98 84 100 78C101 74 104 72 107 72Z"
                fill={`url(#snout-${uid})`}
                stroke="#442D1E"
                strokeWidth="2.2"
              />
              {/* Folded cute ear */}
              <ellipse
                cx="86"
                cy="62"
                rx="6"
                ry="4.5"
                transform="rotate(-24 86 62)"
                fill="#A96E40"
                stroke="#442D1E"
                strokeWidth="2.4"
              />
              {/* Peaceful closed sleeping eye */}
              <path
                d="M91 77C94 80 98 80 101 77"
                stroke="#3A2315"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {/* Rosy cozy cheek */}
              <ellipse cx="94" cy="85" rx="5.5" ry="3.2" fill="#E8846B" fillOpacity="0.45" />
              {/* Tiny tucked paw */}
              <ellipse
                cx="100"
                cy="101"
                rx="9"
                ry="5"
                fill="#9A6136"
                stroke="#442D1E"
                strokeWidth="2.4"
              />
              {/* Yuzu resting calmly on Capy's back */}
              <g transform="translate(-18, 22)">
                <circle cx="84" cy="29" r="9.5" fill={`url(#yuzu-${uid})`} stroke="#442D1E" strokeWidth="2.2" />
                <path d="M84 20C87 15 93 15 95 18.5C91.5 21 87 21.5 84 20Z" fill="#6FA36B" stroke="#442D1E" strokeWidth="1.6" strokeLinejoin="round" />
              </g>

              {/* Floating gentle zZz */}
              <motion.g
                animate={{ y: [0, -10, -16], opacity: [0, 0.9, 0] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: "easeOut" }}
              >
                <text x="108" y="48" fill="#6B5344" fontSize="12" fontWeight="700" fontFamily="serif" fontStyle="italic">
                  z
                </text>
              </motion.g>
              <motion.g
                animate={{ y: [0, -12, -20], opacity: [0, 0.85, 0] }}
                transition={{ duration: 2.6, delay: 0.85, repeat: Infinity, ease: "easeOut" }}
              >
                <text x="118" y="38" fill="#6B5344" fontSize="15" fontWeight="700" fontFamily="serif" fontStyle="italic">
                  Z
                </text>
              </motion.g>
            </g>
          ) : (
            /* ================= FULL-BODY GHIBLI CAPYBARA ================= */
            <g>
              {/* Back-far legs (behind torso) */}
              <motion.g
                style={{ originX: "44px", originY: "88px" }}
                animate={
                  isWalk
                    ? { rotate: [18, -18, 18] }
                    : isDrag
                      ? { rotate: [14, -10, 14] }
                      : { rotate: 0 }
                }
                transition={{
                  duration: isWalk ? 0.62 : 0.7,
                  repeat: isWalk || isDrag ? Infinity : 0,
                  ease: "easeInOut",
                }}
              >
                <rect
                  x="38"
                  y="85"
                  width="12"
                  height="21"
                  rx="6"
                  fill="#8A522B"
                  stroke="#442D1E"
                  strokeWidth="2.5"
                />
              </motion.g>

              <motion.g
                style={{ originX: "84px", originY: "86px" }}
                animate={
                  isWalk
                    ? { rotate: [-18, 18, -18] }
                    : isDrag
                      ? { rotate: [-12, 14, -12] }
                      : isWorking
                        ? { rotate: [-10, -24, -10] }
                        : { rotate: 0 }
                }
                transition={{
                  duration: isWalk ? 0.62 : isWorking ? 0.35 : 0.7,
                  repeat: isWalk || isDrag || isWorking ? Infinity : 0,
                  ease: "easeInOut",
                }}
              >
                <rect
                  x="78"
                  y="83"
                  width="12"
                  height="22"
                  rx="6"
                  fill="#8A522B"
                  stroke="#442D1E"
                  strokeWidth="2.5"
                />
              </motion.g>

              {/* Soft plump storybook body */}
              <path
                d="M25 75C24 53 41 44 66 45C88 46 101 56 101 75C101 91 88 99 63 99C38 99 26 91 25 75Z"
                fill={`url(#furMain-${uid})`}
                stroke="#442D1E"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Cream sunlit belly patch */}
              <path
                d="M39 87C47 93 74 94 84 87C82 95 72 97 61 97C49 97 41 93 39 87Z"
                fill={`url(#furBelly-${uid})`}
              />

              {/* Painterly Ghibli sunlit back highlight & tiny fur strokes */}
              <path
                d="M40 53C52 48.5 68 48.5 78 52.5"
                stroke="#F4D7B0"
                strokeOpacity="0.65"
                strokeWidth="3.6"
                strokeLinecap="round"
              />
              <path
                d="M33 67C35 65 37 64 39 64.5"
                stroke="#7E4C28"
                strokeOpacity="0.45"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M52 72C54.5 70.8 57 70.5 59 71.2"
                stroke="#7E4C28"
                strokeOpacity="0.4"
                strokeWidth="2"
                strokeLinecap="round"
              />

              {/* Front-near legs */}
              <motion.g
                style={{ originX: "49px", originY: "89px" }}
                animate={
                  isWalk
                    ? { rotate: [-20, 20, -20] }
                    : isDrag
                      ? { rotate: [-14, 12, -14] }
                      : { rotate: 0 }
                }
                transition={{
                  duration: isWalk ? 0.62 : 0.68,
                  repeat: isWalk || isDrag ? Infinity : 0,
                  ease: "easeInOut",
                }}
              >
                <rect
                  x="43"
                  y="86"
                  width="13"
                  height="22"
                  rx="6.5"
                  fill="#B17645"
                  stroke="#442D1E"
                  strokeWidth="2.6"
                />
                {/* Little toe crease */}
                <path d="M49 105V107" stroke="#442D1E" strokeWidth="1.8" strokeLinecap="round" />
              </motion.g>

              <motion.g
                style={{ originX: "89px", originY: "86px" }}
                animate={
                  isWalk
                    ? { rotate: [20, -20, 20] }
                    : isDrag
                      ? { rotate: [16, -12, 16] }
                      : isWorking
                        ? { rotate: [-38, -52, -38] }
                        : isCoffee || isYuzu
                          ? { rotate: [-42, -48, -42] }
                          : { rotate: 0 }
                }
                transition={{
                  duration: isWalk ? 0.62 : isWorking ? 0.32 : 1.1,
                  repeat: isWalk || isDrag || isWorking || isCoffee || isYuzu ? Infinity : 0,
                  ease: "easeInOut",
                }}
              >
                <rect
                  x="83"
                  y="84"
                  width="13"
                  height="22"
                  rx="6.5"
                  fill="#B17645"
                  stroke="#442D1E"
                  strokeWidth="2.6"
                />
                <path d="M89.5 103V105" stroke="#442D1E" strokeWidth="1.8" strokeLinecap="round" />
              </motion.g>

              {/* Cozy sage studio neckerchief */}
              <path
                d="M72 56C82 64 96 68 103 65C105 71 98 78 86 76C77 74 71 67 68 60Z"
                fill={`url(#scarf-${uid})`}
                stroke="#442D1E"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              {/* Fluttering scarf tail */}
              <motion.path
                d="M76 68L66 80L74 83L82 72Z"
                fill="#5E955E"
                stroke="#442D1E"
                strokeWidth="2.2"
                strokeLinejoin="round"
                style={{ originX: "77px", originY: "70px" }}
                animate={
                  isWalk || isDrag
                    ? { rotate: [0, 14, -6, 0] }
                    : { rotate: [0, 4, 0] }
                }
                transition={{ duration: isWalk ? 0.62 : 2.8, repeat: Infinity, ease: "easeInOut" }}
              />

              {/* ================= EXPRESSIVE HEAD GROUP ================= */}
              <motion.g
                style={{ originX: "92px", originY: "56px" }}
                animate={
                  isWorking
                    ? { rotate: [0, 3, 0, 2, 0] }
                    : isHappy || isYuzu
                      ? { rotate: [-3, 4, -3] }
                      : isWalk
                        ? { y: [0, -1.2, 0] }
                        : { rotate: [0, 1.4, 0] }
                }
                transition={{
                  duration: isWorking ? 1.2 : isWalk ? 0.62 : 3.4,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                {/* Far ear */}
                <ellipse
                  cx="82"
                  cy="31"
                  rx="6.2"
                  ry="7.5"
                  transform="rotate(-18 82 31)"
                  fill="#9A6136"
                  stroke="#442D1E"
                  strokeWidth="2.5"
                />

                {/* Iconic boxy-yet-plush Ghibli capybara head silhouette */}
                <path
                  d="M71 48C72 32 84 26 101 28C116 30 126 39 126 53C126 65 117 72 100 72C83 72 70 63 71 48Z"
                  fill={`url(#furHead-${uid})`}
                  stroke="#442D1E"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Soft sunlit forehead highlight */}
                <path
                  d="M84 33C92 31 103 31.5 110 34.5"
                  stroke="#F7DFBE"
                  strokeOpacity="0.65"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                {/* Near animated twitching ear */}
                <motion.g
                  style={{ originX: "78px", originY: "37px" }}
                  animate={{ rotate: [0, -9, 0, 0, 0] }}
                  transition={{
                    duration: 4.6,
                    repeat: Infinity,
                    times: [0, 0.06, 0.13, 0.85, 1],
                    ease: "easeInOut",
                  }}
                >
                  <ellipse
                    cx="76"
                    cy="34"
                    rx="6.5"
                    ry="7.5"
                    transform="rotate(-24 76 34)"
                    fill="#B67A49"
                    stroke="#442D1E"
                    strokeWidth="2.5"
                  />
                  <ellipse
                    cx="76"
                    cy="34.5"
                    rx="3"
                    ry="4"
                    transform="rotate(-24 76 34.5)"
                    fill="#784624"
                  />
                </motion.g>

                {/* Characteristic dark rounded capybara snout */}
                <path
                  d="M108 42C119 41.5 127 46.5 126.5 56C126 65 118.5 70.5 109 69.5C102 68.5 100 61.5 101 52.5C101.8 46 104 42.3 108 42Z"
                  fill={`url(#snout-${uid})`}
                  stroke="#442D1E"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />

                {/* Nostrils */}
                <ellipse cx="117.5" cy="49.5" rx="2.3" ry="1.7" transform="rotate(-15 117.5 49.5)" fill="#2F1B0E" />
                <ellipse cx="123.5" cy="50" rx="1.6" ry="1.4" fill="#2F1B0E" />

                {/* Expressive mouth */}
                {isDrag ? (
                  <ellipse cx="117" cy="61.5" rx="2.8" ry="3.2" fill="#3B2112" />
                ) : isYuzu ? (
                  <motion.path
                    d="M111 60.5C114 63.5 119 63.5 121.5 60.5"
                    stroke="#2F1B0E"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    animate={{ scaleY: [1, 1.35, 1] }}
                    transition={{ duration: 0.45, repeat: Infinity }}
                    style={{ originX: "116px", originY: "61px" }}
                  />
                ) : isHappy || isCoffee ? (
                  <path
                    d="M110 59.5C113.5 64 119.5 64 122.5 59.5"
                    stroke="#2F1B0E"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                  />
                ) : (
                  <path
                    d="M112 60.5C115 62.5 118.5 62.5 121 60.5"
                    stroke="#2F1B0E"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                )}

                {/* Warm Ghibli peach-terracotta cheek blush */}
                <ellipse
                  cx="95"
                  cy="58.5"
                  rx="6.2"
                  ry="3.6"
                  fill="#EA7E66"
                  fillOpacity={isHappy || isYuzu || isCoffee ? 0.58 : 0.36}
                />

                {/* Eyes — gentle Ghibli capybara chill or joyful squint */}
                {isHappy || isYuzu || isCoffee ? (
                  <path
                    d="M91 47.5C94 43.5 99.5 43.5 102.5 47.5"
                    stroke="#2F1B0E"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                ) : isDrag ? (
                  <g>
                    <circle cx="96.5" cy="46.5" r="4.2" fill="#2B180C" />
                    <circle cx="98" cy="45" r="1.5" fill="#FFFFFF" />
                  </g>
                ) : (
                  <motion.g
                    style={{ originX: "96.5px", originY: "46.5px" }}
                    animate={
                      isWorking
                        ? { x: [0, 2, 0] }
                        : { scaleY: [1, 1, 0.08, 1, 1] }
                    }
                    transition={
                      isWorking
                        ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" }
                        : {
                            duration: 4.4,
                            repeat: Infinity,
                            times: [0, 0.88, 0.92, 0.96, 1],
                            ease: "easeInOut",
                          }
                    }
                  >
                    {/* Relaxed signature capybara half-lidded eye */}
                    <ellipse cx="96.5" cy="47" rx="4" ry="3.3" fill="#2B180C" />
                    <circle cx="97.8" cy="45.8" r="1.2" fill="#FFFFFF" />
                    <path
                      d="M91 44.5C94.5 43.2 99 43.4 102.2 44.8"
                      stroke="#5C361B"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </motion.g>
                )}

                {/* Headgear: Director Headphones when Working, otherwise Signature Balanced Golden Yuzu! */}
                {isWorking ? (
                  <g>
                    {/* Vintage cream & slate studio headphones */}
                    <path
                      d="M78 36C79 20 96 17 104 28"
                      stroke="#334155"
                      strokeWidth="4.2"
                      strokeLinecap="round"
                    />
                    <rect
                      x="71"
                      y="34"
                      width="10"
                      height="15"
                      rx="5"
                      fill="#1E293B"
                      stroke="#94A3B8"
                      strokeWidth="1.8"
                    />
                    <circle cx="76" cy="41.5" r="2.2" fill="#38BDF8" />
                    {/* Tiny round director glasses */}
                    <circle
                      cx="97"
                      cy="46.5"
                      r="7"
                      fill="#E0F2FE"
                      fillOpacity="0.28"
                      stroke="#334155"
                      strokeWidth="1.9"
                    />
                    <path d="M90 46.5L81 44" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
                  </g>
                ) : (
                  /* Balanced Golden Yuzu with sage leaf */
                  <motion.g
                    style={{ originX: "96px", originY: "28px" }}
                    animate={
                      isWalk
                        ? { y: [0, -1.8, 0], rotate: [-4, 4, -4] }
                        : { y: [0, -1, 0], rotate: [-2, 2, -2] }
                    }
                    transition={{
                      duration: isWalk ? 0.62 : 3.2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  >
                    <circle
                      cx="96"
                      cy="19.5"
                      r="9.8"
                      fill={`url(#yuzu-${uid})`}
                      stroke="#442D1E"
                      strokeWidth="2.3"
                    />
                    <ellipse
                      cx="92.8"
                      cy="16.2"
                      rx="2.8"
                      ry="1.6"
                      transform="rotate(-24 92.8 16.2)"
                      fill="#FFFFFF"
                      fillOpacity="0.55"
                    />
                    <path
                      d="M96 10C99 5.5 105.5 5.5 108 9C104 11.8 99.5 12 96 10Z"
                      fill="#6FA36B"
                      stroke="#442D1E"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                  </motion.g>
                )}
              </motion.g>

              {/* ================= INTERACTIVE PROPS ================= */}

              {/* Working Mode: Cozy miniature director laptop + pulsing screenplay lines */}
              {isWorking && (
                <g transform="translate(88, 66)">
                  <rect
                    x="12"
                    y="15"
                    width="30"
                    height="20"
                    rx="4"
                    fill="#1E293B"
                    stroke="#442D1E"
                    strokeWidth="2"
                  />
                  <rect
                    x="15"
                    y="18"
                    width="24"
                    height="14"
                    rx="2"
                    fill={`url(#laptopGlow-${uid})`}
                  />
                  <motion.rect
                    x="17.5"
                    y="21"
                    height="2.2"
                    rx="1.1"
                    fill="#0F172A"
                    animate={{ width: [5, 18, 18, 5] }}
                    transition={{ duration: 1.1, repeat: Infinity }}
                  />
                  <motion.rect
                    x="17.5"
                    y="25.5"
                    height="2.2"
                    rx="1.1"
                    fill="#1E3A8A"
                    animate={{ width: [4, 14, 14, 4] }}
                    transition={{ duration: 1.1, delay: 0.25, repeat: Infinity }}
                  />
                  {/* Laptop base */}
                  <path
                    d="M4 35H44L41 39H7L4 35Z"
                    fill="#CBD5E1"
                    stroke="#442D1E"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  {/* Sparkle above laptop */}
                  <motion.path
                    d="M36 2L38 7L43 9L38 11L36 16L34 11L29 9L34 7L36 2Z"
                    fill="#F59E0B"
                    animate={{ scale: [0.75, 1.15, 0.75], opacity: [0.65, 1, 0.65] }}
                    transition={{ duration: 1.1, repeat: Infinity }}
                    style={{ originX: "36px", originY: "9px" }}
                  />
                </g>
              )}

              {/* Coffee Treat Prop: Steaming handmade ceramic mug */}
              {isCoffee && (
                <g transform="translate(96, 70)">
                  <path
                    d="M22 10C27 10 28 19 22 19"
                    stroke="#442D1E"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <rect
                    x="6"
                    y="7"
                    width="17"
                    height="17"
                    rx="4.5"
                    fill="#FAF3E8"
                    stroke="#442D1E"
                    strokeWidth="2.2"
                  />
                  <rect x="9" y="9.5" width="11" height="3.2" rx="1.6" fill="#6D4428" />
                  <motion.path
                    d="M11 4C10 1 13 -2 12 -5"
                    stroke="#A88B73"
                    strokeWidth="2"
                    strokeLinecap="round"
                    animate={{ y: [0, -5], opacity: [0.85, 0] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut" }}
                  />
                  <motion.path
                    d="M17 3C16 0 19 -3 18 -6"
                    stroke="#A88B73"
                    strokeWidth="2"
                    strokeLinecap="round"
                    animate={{ y: [0, -6], opacity: [0.8, 0] }}
                    transition={{ duration: 1.4, delay: 0.45, repeat: Infinity, ease: "easeOut" }}
                  />
                </g>
              )}

              {/* Yuzu Treat Prop: Juicy citrus wedge + sparkles */}
              {isYuzu && (
                <g transform="translate(98, 70)">
                  <path
                    d="M6 16C9 7 22 7 25 16C20 20 11 20 6 16Z"
                    fill="#FDE047"
                    stroke="#442D1E"
                    strokeWidth="2.1"
                    strokeLinejoin="round"
                  />
                  <path d="M15.5 10V17.5M10.5 13L15.5 15.5L20.5 13" stroke="#EA580C" strokeWidth="1.4" strokeLinecap="round" />
                  <motion.circle
                    cx="26"
                    cy="5"
                    r="2.4"
                    fill="#F59E0B"
                    animate={{ scale: [0.6, 1.3, 0.6], opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 0.9, repeat: Infinity }}
                  />
                </g>
              )}

              {/* Happy / Petted floating warm hearts */}
              {isHappy && (
                <motion.g
                  animate={{ y: [0, -14], opacity: [0, 1, 0], scale: [0.7, 1.1, 0.9] }}
                  transition={{ duration: 1.2, repeat: Infinity, ease: "easeOut" }}
                >
                  <path
                    d="M116 20C116 17.5 119.5 16.5 121 19C122.5 16.5 126 17.5 126 20C126 23.2 121 26.5 121 26.5C121 26.5 116 23.2 116 20Z"
                    fill="#F472B6"
                    stroke="#442D1E"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </motion.g>
              )}
            </g>
          )}
        </svg>
      </div>
    </motion.div>
  );
}

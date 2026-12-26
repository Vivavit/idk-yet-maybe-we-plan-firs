"use client";

import React, { useId } from "react";
import { motion } from "framer-motion";
import { MascotAnimal } from "@/lib/mascot";

interface CuteAnimalArtProps {
  animal: MascotAnimal;
  mood?: "idle" | "happy" | "loading";
  className?: string;
}

export function CuteAnimalArt({
  animal,
  mood = "idle",
  className = "h-20 w-20",
}: CuteAnimalArtProps) {
  const uid = useId().replace(/:/g, "");

  if (animal === "cat") {
    return <CuteCatSvg uid={uid} mood={mood} className={className} />;
  }
  return <CuteCapybaraSvg uid={uid} mood={mood} className={className} />;
}

function CuteCapybaraSvg({
  uid,
  mood,
  className,
}: {
  uid: string;
  mood: "idle" | "happy" | "loading";
  className: string;
}) {
  const isExcited = mood === "happy" || mood === "loading";

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Soft Ground Shadow */}
      <ellipse
        cx="40"
        cy="71"
        rx="23"
        ry="4.5"
        fill="currentColor"
        opacity="0.11"
      />

      {/* Main Cozy Capybara Body + Head Group */}
      <motion.g
        animate={
          mood === "loading"
            ? { y: [0, -4.5, 0], rotate: [0, -1.5, 1.5, 0] }
            : mood === "happy"
              ? { y: [0, -5, 0], scale: [1, 1.04, 1] }
              : { y: [0, -1.8, 0] }
        }
        transition={
          mood === "loading"
            ? { duration: 1.35, repeat: Infinity, ease: [0.45, 0, 0.55, 1] }
            : mood === "happy"
              ? { duration: 0.42 }
              : { duration: 3.2, repeat: Infinity, ease: "easeInOut" }
        }
      >
        {/* Left Ear (gently twitches) */}
        <motion.g
          style={{ originX: "23px", originY: "28px" }}
          animate={
            isExcited
              ? { rotate: [0, -10, 4, 0] }
              : { rotate: [0, 0, -8, 0, 0] }
          }
          transition={{
            duration: isExcited ? 1.1 : 4.2,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        >
          <ellipse
            cx="21.5"
            cy="26.5"
            rx="5.4"
            ry="6.4"
            transform="rotate(-18 21.5 26.5)"
            fill="#9E6B42"
          />
          <ellipse
            cx="21.8"
            cy="27"
            rx="2.9"
            ry="3.6"
            transform="rotate(-18 21.8 27)"
            fill="#754A2B"
          />
        </motion.g>

        {/* Right Ear (gently twitches) */}
        <motion.g
          style={{ originX: "57px", originY: "28px" }}
          animate={
            isExcited
              ? { rotate: [0, 10, -4, 0] }
              : { rotate: [0, 0, 8, 0, 0] }
          }
          transition={{
            duration: isExcited ? 1.1 : 4.2,
            repeat: Infinity,
            delay: 0.25,
            ease: "easeInOut",
          }}
        >
          <ellipse
            cx="58.5"
            cy="26.5"
            rx="5.4"
            ry="6.4"
            transform="rotate(18 58.5 26.5)"
            fill="#9E6B42"
          />
          <ellipse
            cx="58.2"
            cy="27"
            rx="2.9"
            ry="3.6"
            transform="rotate(18 58.2 27)"
            fill="#754A2B"
          />
        </motion.g>

        {/* Chubby Pear Body */}
        <ellipse
          cx="40"
          cy="54"
          rx="23"
          ry="16.5"
          fill={`url(#capyBody-${uid})`}
        />
        {/* Soft Warm Belly Patch */}
        <ellipse cx="40" cy="57.5" rx="14.5" ry="10.5" fill="#DFBB97" opacity="0.62" />

        {/* Little Tucked Front Paws */}
        <ellipse cx="29.5" cy="65.5" rx="5.2" ry="3.5" fill="#7D5131" />
        <ellipse cx="50.5" cy="65.5" rx="5.2" ry="3.5" fill="#7D5131" />

        {/* Rounded Cozy Capybara Head */}
        <rect
          x="19"
          y="22.5"
          width="42"
          height="30.5"
          rx="15"
          fill={`url(#capyHead-${uid})`}
        />

        {/* Soft Darker Muzzle Oval */}
        <ellipse cx="40" cy="43" rx="11.5" ry="8.2" fill="#9E6B42" opacity="0.6" />

        {/* Rosy Cheeks */}
        <ellipse cx="25.5" cy="42.5" rx="3.8" ry="2.4" fill="#F6A5A5" opacity="0.62" />
        <ellipse cx="54.5" cy="42.5" rx="3.8" ry="2.4" fill="#F6A5A5" opacity="0.62" />

        {/* Eyes */}
        {isExcited ? (
          <>
            <path
              d="M27.5 36.5C28.8 34.4 31.6 34.4 32.9 36.5"
              stroke="#2C1B11"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M47.1 36.5C48.4 34.4 51.2 34.4 52.5 36.5"
              stroke="#2C1B11"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            {/* Chill Capybara Blinking Eyes */}
            <motion.g
              style={{ originX: "30px", originY: "36px" }}
              animate={{ scaleY: [1, 1, 0.14, 1, 1] }}
              transition={{
                duration: 4.6,
                repeat: Infinity,
                times: [0, 0.88, 0.92, 0.96, 1],
              }}
            >
              <ellipse cx="30" cy="36" rx="2.7" ry="2.2" fill="#2C1B11" />
              <circle cx="29.1" cy="35.2" r="0.8" fill="white" />
            </motion.g>
            <motion.g
              style={{ originX: "50px", originY: "36px" }}
              animate={{ scaleY: [1, 1, 0.14, 1, 1] }}
              transition={{
                duration: 4.6,
                repeat: Infinity,
                times: [0, 0.88, 0.92, 0.96, 1],
              }}
            >
              <ellipse cx="50" cy="36" rx="2.7" ry="2.2" fill="#2C1B11" />
              <circle cx="49.1" cy="35.2" r="0.8" fill="white" />
            </motion.g>
          </>
        )}

        {/* Iconic Wide Capybara Nose & Chill Y-Smile */}
        <path
          d="M36.3 40.3C36.3 39.2 37.9 38.6 40 38.6C42.1 38.6 43.7 39.2 43.7 40.3C43.7 41.5 42.1 42.7 40 42.7C37.9 42.7 36.3 41.5 36.3 40.3Z"
          fill="#4A2E1A"
        />
        <path
          d="M40 42.6V45.1M40 45.1C38.7 46.3 36.9 46.2 36 45.2M40 45.1C41.3 46.3 43.1 46.2 44 45.2"
          stroke="#4A2E1A"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Signature Yuzu Orange Perched on Top of Head */}
        <motion.g
          animate={
            mood === "loading"
              ? { y: [0, -3.5, 0], rotate: [-4, 5, -4] }
              : { y: [0, -1.2, 0], rotate: [-2, 2, -2] }
          }
          style={{ originX: "40px", originY: "18px" }}
          transition={{
            duration: mood === "loading" ? 1.35 : 3.2,
            repeat: Infinity,
            delay: 0.12,
            ease: "easeInOut",
          }}
        >
          <circle cx="40" cy="16.5" r="7.2" fill={`url(#yuzuGrad-${uid})`} />
          {/* Glossy highlight on orange */}
          <ellipse
            cx="37.4"
            cy="14.2"
            rx="2.2"
            ry="1.2"
            transform="rotate(-25 37.4 14.2)"
            fill="white"
            opacity="0.45"
          />
          {/* Little Stem & Fresh Green Leaf */}
          <path
            d="M40 9.8V7.6"
            stroke="#5B3A1E"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M40.3 8.8C42.6 6.2 46.4 6.5 47.4 9.1C45 10.7 42 10.6 40.3 8.8Z"
            fill="#34D399"
          />
        </motion.g>
      </motion.g>

      <defs>
        <linearGradient
          id={`capyHead-${uid}`}
          x1="40"
          y1="22"
          x2="40"
          y2="54"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#CE9B6E" />
          <stop offset="1" stopColor="#AC764A" />
        </linearGradient>
        <linearGradient
          id={`capyBody-${uid}`}
          x1="40"
          y1="38"
          x2="40"
          y2="71"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#C18C60" />
          <stop offset="1" stopColor="#9B673E" />
        </linearGradient>
        <linearGradient
          id={`yuzuGrad-${uid}`}
          x1="34"
          y1="10"
          x2="46"
          y2="23"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FCD34D" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function CuteCatSvg({
  uid,
  mood,
  className,
}: {
  uid: string;
  mood: "idle" | "happy" | "loading";
  className: string;
}) {
  const isExcited = mood === "happy" || mood === "loading";

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Soft Ground Shadow */}
      <ellipse
        cx="40"
        cy="71"
        rx="21"
        ry="4.2"
        fill="currentColor"
        opacity="0.11"
      />

      {/* Swaying Cozy Tail */}
      <motion.path
        d="M57 62C66 60 70 52 67 45C65.5 41.5 62 42 61.5 45"
        stroke="#DDA16E"
        strokeWidth="6.2"
        strokeLinecap="round"
        style={{ originX: "57px", originY: "62px" }}
        animate={{ rotate: isExcited ? [-10, 14, -10] : [-5, 7, -5] }}
        transition={{
          duration: isExcited ? 1.05 : 2.8,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Main Cat Loaf Body + Head */}
      <motion.g
        animate={
          mood === "loading"
            ? { y: [0, -5, 0], rotate: [0, -2, 2, 0] }
            : mood === "happy"
              ? { y: [0, -5, 0], scale: [1, 1.04, 1] }
              : { y: [0, -1.8, 0] }
        }
        transition={
          mood === "loading"
            ? { duration: 1.25, repeat: Infinity, ease: [0.45, 0, 0.55, 1] }
            : mood === "happy"
              ? { duration: 0.42 }
              : { duration: 3.1, repeat: Infinity, ease: "easeInOut" }
        }
      >
        {/* Pointy Cat Ears */}
        <motion.g
          style={{ originX: "25px", originY: "25px" }}
          animate={{ rotate: isExcited ? [0, -8, 3, 0] : [0, 0, -6, 0, 0] }}
          transition={{ duration: isExcited ? 1.1 : 4.3, repeat: Infinity }}
        >
          <path
            d="M20 33L17.5 14.5C17.3 13.1 18.8 12.1 20 12.9L34 21.5L20 33Z"
            fill="#E2A46D"
          />
          <path d="M21.5 29L20.3 17.5L29.5 22.8L21.5 29Z" fill="#FBCFE8" />
        </motion.g>
        <motion.g
          style={{ originX: "55px", originY: "25px" }}
          animate={{ rotate: isExcited ? [0, 8, -3, 0] : [0, 0, 6, 0, 0] }}
          transition={{
            duration: isExcited ? 1.1 : 4.3,
            repeat: Infinity,
            delay: 0.2,
          }}
        >
          <path
            d="M60 33L62.5 14.5C62.7 13.1 61.2 12.1 60 12.9L46 21.5L60 33Z"
            fill="#E2A46D"
          />
          <path d="M58.5 29L59.7 17.5L50.5 22.8L58.5 29Z" fill="#FBCFE8" />
        </motion.g>

        {/* Soft Cream Loaf Body */}
        <ellipse
          cx="40"
          cy="55"
          rx="20.5"
          ry="15"
          fill={`url(#catBody-${uid})`}
          stroke="#E5CDB4"
          strokeWidth="1.2"
        />
        {/* Warm Calico Spot on Side */}
        <path
          d="M52 46C57.5 48.5 60 54 58.5 59.5C54 60 49.5 57.5 48.5 53C47.8 49.8 49.5 46.8 52 46Z"
          fill="#E5A872"
          opacity="0.72"
        />

        {/* Little Tucked Paws */}
        <ellipse cx="31" cy="66" rx="5" ry="3.3" fill="#FFFDF9" stroke="#E5CDB4" strokeWidth="1.1" />
        <ellipse cx="49" cy="66" rx="5" ry="3.3" fill="#FFFDF9" stroke="#E5CDB4" strokeWidth="1.1" />

        {/* Plump Round Kitty Head */}
        <ellipse
          cx="40"
          cy="37"
          rx="21.5"
          ry="17.5"
          fill={`url(#catHead-${uid})`}
          stroke="#E5CDB4"
          strokeWidth="1.2"
        />

        {/* Cute Forehead Tabby Stripes */}
        <path
          d="M36 21.2V25M40 20.5V25.5M44 21.2V25"
          stroke="#DDA16E"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Rosy Cheeks */}
        <ellipse cx="25" cy="42.5" rx="3.8" ry="2.2" fill="#F9A8D4" opacity="0.58" />
        <ellipse cx="55" cy="42.5" rx="3.8" ry="2.2" fill="#F9A8D4" opacity="0.58" />

        {/* Delicate Whiskers */}
        <path
          d="M14.5 39.5L21 40.5M14 43.2L20.8 42.8M65.5 39.5L59 40.5M66 43.2L59.2 42.8"
          stroke="#B59378"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Eyes */}
        {isExcited ? (
          <>
            <path
              d="M27.5 37.5C28.8 35 31.8 35 33.1 37.5"
              stroke="#3B271D"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M46.9 37.5C48.2 35 51.2 35 52.5 37.5"
              stroke="#3B271D"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <motion.g
              style={{ originX: "30.5px", originY: "37px" }}
              animate={{ scaleY: [1, 1, 0.12, 1, 1] }}
              transition={{
                duration: 4.1,
                repeat: Infinity,
                times: [0, 0.88, 0.92, 0.96, 1],
              }}
            >
              <circle cx="30.5" cy="37" r="3" fill="#3B271D" />
              <circle cx="29.4" cy="35.8" r="1.05" fill="white" />
            </motion.g>
            <motion.g
              style={{ originX: "49.5px", originY: "37px" }}
              animate={{ scaleY: [1, 1, 0.12, 1, 1] }}
              transition={{
                duration: 4.1,
                repeat: Infinity,
                times: [0, 0.88, 0.92, 0.96, 1],
              }}
            >
              <circle cx="49.5" cy="37" r="3" fill="#3B271D" />
              <circle cx="48.4" cy="35.8" r="1.05" fill="white" />
            </motion.g>
          </>
        )}

        {/* Cute Pink Nose & ω Kitty Mouth */}
        <path
          d="M38.2 40.3H41.8L40 42.3L38.2 40.3Z"
          fill="#F472B6"
          stroke="#F472B6"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <path
          d="M35.8 44.3C37 45.7 39 45.4 40 43.8C41 45.4 43 45.7 44.2 44.3"
          stroke="#4A3327"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.g>

      <defs>
        <linearGradient
          id={`catHead-${uid}`}
          x1="40"
          y1="20"
          x2="40"
          y2="55"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFFBF5" />
          <stop offset="1" stopColor="#F9EFE2" />
        </linearGradient>
        <linearGradient
          id={`catBody-${uid}`}
          x1="40"
          y1="40"
          x2="40"
          y2="70"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFF8EE" />
          <stop offset="1" stopColor="#F3E4D2" />
        </linearGradient>
      </defs>
    </svg>
  );
}

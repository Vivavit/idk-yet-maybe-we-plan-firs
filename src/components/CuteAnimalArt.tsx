"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { MascotAnimal } from "@/lib/mascot";
import capyChillImg from "@/assets/images/capybara_chill_portrait_1798280005693.jpg";
import capyHappyImg from "@/assets/images/capybara_happy_portrait_1798280006471.jpg";
import mochiCatImg from "@/assets/images/mochi_cat_portrait_1798280006171.jpg";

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
  const [imgError, setImgError] = useState(false);

  const isExcited = mood === "happy" || mood === "loading";
  const src =
    animal === "cat"
      ? mochiCatImg.src
      : isExcited
        ? capyHappyImg.src
        : capyChillImg.src;

  const alt =
    animal === "cat"
      ? "Mochi the cozy studio cat"
      : isExcited
        ? "Capy the capybara enjoying golden hour sunbeams"
        : "Capy the chill studio capybara with a yuzu orange";

  return (
    <motion.div
      animate={
        mood === "loading"
          ? { y: [0, -4, 0], rotate: [0, -2, 2, 0] }
          : mood === "happy"
            ? { y: [0, -4, 0], scale: [1, 1.06, 1] }
            : { y: [0, -1.5, 0] }
      }
      transition={
        mood === "loading"
          ? { duration: 1.5, repeat: Infinity, ease: [0.45, 0, 0.55, 1] }
          : mood === "happy"
            ? { duration: 0.42 }
            : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }
      }
      className={`relative shrink-0 overflow-hidden rounded-full ring-2 ring-amber-500/25 shadow-[0_6px_16px_rgba(120,76,34,0.18)] ${className}`}
    >
      {imgError ? (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-amber-200 to-orange-300 text-[12px] font-semibold text-amber-950">
          {animal === "cat" ? "Mochi" : "Capy"}
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover object-center transition-transform duration-300"
        />
      )}
    </motion.div>
  );
}

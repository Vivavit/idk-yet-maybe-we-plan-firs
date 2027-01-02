"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { MotionConfig } from "framer-motion";

type Theme = "light" | "dark";

export type ThemeClickOrigin =
  | React.MouseEvent
  | { clientX: number; clientY: number }
  | undefined;

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: (e?: ThemeClickOrigin) => void;
  forceDark: boolean;
  setForceDark: (v: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
  forceDark: false,
  setForceDark: () => {},
});

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

type DocumentWithTransition = Document & {
  startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

function spawnFallbackRipple(x: number, y: number, targetDark: boolean) {
  if (typeof document === "undefined") return;
  const ripple = document.createElement("div");
  const maxR = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );
  Object.assign(ripple.style, {
    position: "fixed",
    left: `${x}px`,
    top: `${y}px`,
    width: `${maxR * 2}px`,
    height: `${maxR * 2}px`,
    marginLeft: `${-maxR}px`,
    marginTop: `${-maxR}px`,
    borderRadius: "9999px",
    pointerEvents: "none",
    zIndex: "9999",
    background: targetDark
      ? "radial-gradient(circle, rgba(9,9,11,0.55) 0%, rgba(9,9,11,0) 70%)"
      : "radial-gradient(circle, rgba(213,228,247,0.65) 0%, rgba(213,228,247,0) 70%)",
    transform: "scale(0)",
    opacity: "1",
    transition: "transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 480ms ease-out",
  });
  document.body.appendChild(ripple);
  requestAnimationFrame(() => {
    ripple.style.transform = "scale(1)";
    ripple.style.opacity = "0";
  });
  setTimeout(() => ripple.remove(), 520);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");
  const [forceDark, setForceDark] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("plan-first-theme") as Theme | null;
      if (saved === "light" || saved === "dark") {
        setThemeState(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  const effectiveTheme: Theme = forceDark ? "dark" : theme;

  useEffect(() => {
    const root = document.documentElement;
    if (effectiveTheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [effectiveTheme]);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem("plan-first-theme", next);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(
    (e?: ThemeClickOrigin) => {
      const next: Theme = theme === "light" ? "dark" : "light";

      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const x =
        e && typeof e.clientX === "number" && e.clientX > 0
          ? e.clientX
          : typeof window !== "undefined"
            ? window.innerWidth / 2
            : 0;
      const y =
        e && typeof e.clientY === "number" && e.clientY > 0
          ? e.clientY
          : typeof window !== "undefined"
            ? window.innerHeight / 2
            : 0;

      const doc = typeof document !== "undefined" ? (document as DocumentWithTransition) : null;

      if (!doc || prefersReducedMotion) {
        setTheme(next);
        return;
      }

      if (typeof doc.startViewTransition === "function") {
        const endRadius = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y)
        );

        const transition = doc.startViewTransition(() => {
          flushSync(() => {
            setTheme(next);
          });
          // Ensure class updates synchronously inside the view transition snapshot
          if (next === "dark") {
            doc.documentElement.classList.add("dark");
          } else if (!forceDark) {
            doc.documentElement.classList.remove("dark");
          }
        });

        transition.ready
          .then(() => {
            doc.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 540,
                easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                pseudoElement: "::view-transition-new(root)",
              }
            );
          })
          .catch(() => {
            // ignore cancelled transitions
          });
      } else {
        spawnFallbackRipple(x, y, next === "dark");
        setTheme(next);
      }
    },
    [theme, forceDark, setTheme]
  );

  return (
    <MotionConfig reducedMotion="user">
      <ThemeContext.Provider
        value={{
          theme: effectiveTheme,
          setTheme,
          toggleTheme,
          forceDark,
          setForceDark,
        }}
      >
        {children}
      </ThemeContext.Provider>
    </MotionConfig>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

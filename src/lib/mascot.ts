"use client";

import { useCallback, useEffect, useState } from "react";

export type MascotAnimal = "capybara" | "cat";

const STORAGE_KEY = "planfirst:mascot-animal";
const EVENT_NAME = "planfirst:mascot-change";

export function loadMascotAnimal(): MascotAnimal {
  if (typeof window === "undefined") return "capybara";
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === "cat" ? "cat" : "capybara";
  } catch {
    return "capybara";
  }
}

export function saveMascotAnimal(animal: MascotAnimal): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, animal);
    window.dispatchEvent(new CustomEvent<MascotAnimal>(EVENT_NAME, { detail: animal }));
  } catch {
    // ignore storage quota errors
  }
}

export function useMascotAnimal(): [MascotAnimal, (next: MascotAnimal) => void] {
  const [animal, setAnimalState] = useState<MascotAnimal>("capybara");

  useEffect(() => {
    setAnimalState(loadMascotAnimal());
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<MascotAnimal>).detail;
      if (detail === "capybara" || detail === "cat") {
        setAnimalState(detail);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setAnimalState(e.newValue === "cat" ? "cat" : "capybara");
      }
    };
    window.addEventListener(EVENT_NAME, onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT_NAME, onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setAnimal = useCallback((next: MascotAnimal) => {
    setAnimalState(next);
    saveMascotAnimal(next);
  }, []);

  return [animal, setAnimal];
}

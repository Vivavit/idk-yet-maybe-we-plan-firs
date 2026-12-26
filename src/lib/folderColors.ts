import { FolderColor } from "./types";

export const FOLDER_COLOR_OPTIONS: {
  id: FolderColor;
  label: string;
  dot: string;
  softBg: string;
  text: string;
}[] = [
  {
    id: "blue",
    label: "Cobalt",
    dot: "#2563EB",
    softBg: "rgba(37, 99, 235, 0.14)",
    text: "#2563EB",
  },
  {
    id: "indigo",
    label: "Indigo",
    dot: "#6366F1",
    softBg: "rgba(99, 102, 241, 0.14)",
    text: "#6366F1",
  },
  {
    id: "emerald",
    label: "Emerald",
    dot: "#10B981",
    softBg: "rgba(16, 185, 129, 0.14)",
    text: "#059669",
  },
  {
    id: "amber",
    label: "Amber",
    dot: "#F59E0B",
    softBg: "rgba(245, 158, 11, 0.14)",
    text: "#D97706",
  },
  {
    id: "rose",
    label: "Rose",
    dot: "#F43F5E",
    softBg: "rgba(244, 63, 94, 0.14)",
    text: "#E11D48",
  },
  {
    id: "slate",
    label: "Slate",
    dot: "#64748B",
    softBg: "rgba(100, 116, 139, 0.15)",
    text: "#475569",
  },
];

export function getFolderColorMeta(color?: FolderColor) {
  return (
    FOLDER_COLOR_OPTIONS.find((c) => c.id === color) || FOLDER_COLOR_OPTIONS[0]
  );
}

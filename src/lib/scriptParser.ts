import { Scene, TimeOfDay } from "./types";
import { generateId } from "./db";

function detectTimeOfDay(text: string): TimeOfDay {
  const upper = text.toUpperCase();
  if (
    upper.includes("GOLDEN") ||
    upper.includes("SUNSET") ||
    upper.includes("SUNRISE") ||
    upper.includes("DAWN") ||
    upper.includes("MAGIC HOUR")
  ) {
    return "Golden Hour";
  }
  if (upper.includes("NIGHT") || upper.includes("DUSK") || upper.includes("MIDNIGHT")) {
    return "Night";
  }
  if (upper.includes("INDOOR") || upper.startsWith("INT.") || upper.includes("INT ")) {
    return "Indoor";
  }
  return "Day";
}

/**
 * Deterministic, 100% offline parser that splits a Full Script into Scene objects
 * using [SCENE ...] brackets or standard screenplay sluglines (INT. / EXT.).
 */
export function parseScriptHeadingsOffline(fullScript: string): Scene[] {
  const lines = fullScript.split(/\r?\n/);
  const headingRegex =
    /^(?:\[SCENE[^\]]*\]|SCENE\s+\d+.*|(?:INT\.|EXT\.|INT\.\/EXT\.|I\/E\.)\s+.+)$/i;

  const chunks: { header: string; bodyLines: string[] }[] = [];
  let current: { header: string; bodyLines: string[] } | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (headingRegex.test(trimmed)) {
      if (current) chunks.push(current);
      current = { header: trimmed, bodyLines: [] };
    } else if (current) {
      if (trimmed !== "---") {
        current.bodyLines.push(rawLine);
      }
    }
  }
  if (current) chunks.push(current);

  if (chunks.length === 0) {
    const clean = fullScript.trim();
    if (!clean) return [];
    return [
      {
        id: generateId("scn"),
        orderIndex: 0,
        title: "Scene 1",
        location: "Location",
        timeOfDay: "Day",
        scriptText: clean,
        notes: "",
      },
    ];
  }

  return chunks.map((chunk, idx) => {
    const cleanHeader = chunk.header.replace(/^\[|\]$/g, "").trim();
    const timeOfDay = detectTimeOfDay(cleanHeader);

    // Try extracting location from "[SCENE 1 — LOCATION — TIME]" or "INT. LOCATION - TIME"
    const parts = cleanHeader
      .split(/\s*[—–-]\s*/)
      .map((p) => p.trim())
      .filter(Boolean);

    let title = `Scene ${idx + 1}`;
    let location = "Location";

    if (/^SCENE\s+\d+/i.test(parts[0] || "")) {
      location = parts[1] || "Location";
      title = parts[1] ? `Scene ${idx + 1} — ${parts[1]}` : `Scene ${idx + 1}`;
    } else {
      const strippedSlug = (parts[0] || cleanHeader).replace(
        /^(?:INT\.\/EXT\.|INT\.|EXT\.|I\/E\.)\s*/i,
        ""
      );
      location = strippedSlug || "Location";
      title = `Scene ${idx + 1} — ${location}`;
    }

    const bodyText = chunk.bodyLines.join("\n").trim();

    return {
      id: generateId("scn"),
      orderIndex: idx,
      title,
      location,
      timeOfDay,
      scriptText: bodyText,
      notes: "",
    };
  });
}

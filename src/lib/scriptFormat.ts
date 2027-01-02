export type ScreenplayBlock =
  | { kind: "scene"; heading: string; sceneNumber?: string }
  | { kind: "visual"; label: string; text: string }
  | { kind: "sound"; label: string; text: string }
  | { kind: "dialogue"; speaker: string; text: string }
  | { kind: "action"; text: string };

/**
 * Turns a compressed/single-line script into clean, airy screenplay formatting
 * with proper line breaks before scene headings, Visual/Sound cues, and dialogue.
 */
export function formatScreenplayText(raw: string): string {
  if (!raw || !raw.trim()) return "";

  let text = raw.replace(/\r\n/g, "\n").trim();

  // Break before inline [SCENE ...] headers
  text = text.replace(/\s*(?=\[SCENE\s*\d*[^\]]*\])/gi, "\n\n");
  // Break right after ] when a scene header runs directly into Visual: or action text
  text = text.replace(/(\[SCENE[^\]]*\])[ \t]+(?=\S)/gi, "$1\n\n");

  // Break before inline INT. / EXT. sluglines (when not already at start of line or inside brackets)
  text = text.replace(/(?<=[.!?])\s+(?=(?:INT\.|EXT\.|INT\/EXT\.)\s+[A-Z])/g, "\n\n");

  // Break before inline Visual: / Camera: / Shot: / Action: / Sound: / Audio: / SFX: / Music:
  text = text.replace(
    /\s+(?=(?:Visual|Camera|Shot|Action|Sound|Audio|SFX|Music)\s*:)/gi,
    "\n"
  );

  // Break before inline ALL-CAPS speaker cues like `ARTIST (VO):`, `NARRATOR:`, `HOST (O.S.):`
  text = text.replace(
    /\s+(?=[A-Z][A-Z0-9\s.'-]{1,26}(?:\s*\((?:VO|V\.O\.|OS|O\.S\.|CONT'D|FILTERED)\))?\s*:)/g,
    "\n\n"
  );

  // Normalize excessive blank lines and tidy spacing
  const lines = text.split("\n").map((l) => l.trimEnd());
  const out: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      if (out.length > 0 && out[out.length - 1] !== "") {
        out.push("");
      }
      continue;
    }

    const isSceneHeader =
      /^\[SCENE\b/i.test(line) ||
      /^SCENE\s+\d+/i.test(line) ||
      /^(?:INT\.|EXT\.|INT\/EXT\.)\s+/i.test(line);

    const isDialogueHeader =
      /^[A-Z][A-Z0-9\s.'-]{1,26}(?:\s*\((?:VO|V\.O\.|OS|O\.S\.|CONT'D|FILTERED)\))?\s*:/.test(
        line
      ) && !/^(?:VISUAL|CAMERA|SHOT|ACTION|SOUND|AUDIO|SFX|MUSIC)\s*:/i.test(line);

    // Ensure breathing room before new scenes and spoken dialogue blocks
    if ((isSceneHeader || isDialogueHeader) && out.length > 0 && out[out.length - 1] !== "") {
      out.push("");
    }

    out.push(line);

    // Ensure breathing room right after a scene header
    if (isSceneHeader) {
      out.push("");
    }
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Parses a screenplay into structured visual blocks for clean studio display.
 */
export function parseScreenplayBlocks(raw: string): ScreenplayBlock[] {
  const formatted = formatScreenplayText(raw);
  if (!formatted) return [];

  const lines = formatted.split("\n");
  const blocks: ScreenplayBlock[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Scene heading: [SCENE 1 — INT. ...] or INT./EXT. ...
    const bracketScene = line.match(/^\[(?:SCENE\s*(\d+)?\s*[—–:-]?\s*)?(.+)\]$/i);
    if (bracketScene && /^\[SCENE/i.test(line)) {
      blocks.push({
        kind: "scene",
        sceneNumber: bracketScene[1] || undefined,
        heading: bracketScene[2].trim(),
      });
      continue;
    }

    if (/^(?:SCENE\s+\d+|INT\.|EXT\.|INT\/EXT\.)/i.test(line)) {
      const numMatch = line.match(/^SCENE\s+(\d+)\s*[—–:-]?\s*(.*)$/i);
      blocks.push({
        kind: "scene",
        sceneNumber: numMatch?.[1],
        heading: numMatch ? numMatch[2].trim() || line : line,
      });
      continue;
    }

    // Visual / Camera / Shot cue
    const visualMatch = line.match(/^(Visual|Camera|Shot|Action)\s*:\s*(.*)$/i);
    if (visualMatch) {
      blocks.push({
        kind: "visual",
        label: visualMatch[1].toUpperCase(),
        text: visualMatch[2].trim(),
      });
      continue;
    }

    // Sound / Audio / SFX / Music cue
    const soundMatch = line.match(/^(Sound|Audio|SFX|Music)\s*:\s*(.*)$/i);
    if (soundMatch) {
      blocks.push({
        kind: "sound",
        label: soundMatch[1].toUpperCase(),
        text: soundMatch[2].trim(),
      });
      continue;
    }

    // Dialogue / VO line: SPEAKER (VO): text
    const dialogueMatch = line.match(
      /^([A-Z][A-Z0-9\s.'-]{1,26}(?:\s*\((?:VO|V\.O\.|OS|O\.S\.|CONT'D|FILTERED)\))?)\s*:\s*(.*)$/
    );
    if (dialogueMatch) {
      blocks.push({
        kind: "dialogue",
        speaker: dialogueMatch[1].trim(),
        text: dialogueMatch[2].trim(),
      });
      continue;
    }

    // Default action / beat line
    blocks.push({ kind: "action", text: line });
  }

  return blocks;
}

import { getGeminiServerClient } from "@/lib/geminiServer";
import { formatScreenplayText } from "@/lib/scriptFormat";

function cleanStr(val: unknown, maxLen: number, fallback = ""): string {
  if (typeof val !== "string") return fallback;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function extractThoughtText(delta: unknown): string {
  if (!delta || typeof delta !== "object") return "";
  const d = delta as {
    type?: string;
    text?: unknown;
    summary?: unknown;
    content?: unknown;
  };

  if (d.type !== "thought" && d.type !== "thought_summary") return "";

  if (typeof d.text === "string") return d.text;
  if (typeof d.content === "string") return d.content;
  if (d.content && typeof d.content === "object" && "text" in d.content) {
    const maybe = (d.content as { text?: unknown }).text;
    if (typeof maybe === "string") return maybe;
  }
  if (Array.isArray(d.summary)) {
    return d.summary
      .map((item) =>
        item && typeof item === "object" && "text" in item && typeof item.text === "string"
          ? item.text
          : ""
      )
      .join("");
  }
  return "";
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      idea?: unknown;
      format?: unknown;
      duration?: unknown;
      tone?: unknown;
      language?: unknown;
      cameraProfile?: unknown;
      title?: unknown;
    };

    const idea = cleanStr(body?.idea, 2500);
    if (!idea) {
      return new Response(
        JSON.stringify({ error: "Please describe your film or video idea first." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const format = cleanStr(body?.format, 80, "Short Film");
    const duration = cleanStr(body?.duration, 40, "60 seconds");
    const tone = cleanStr(body?.tone, 80, "Cinematic & Warm");
    const language = cleanStr(body?.language, 60, "Same language as the user's idea");
    const cameraProfile = cleanStr(body?.cameraProfile, 120, "4K 24p");
    const currentTitle = cleanStr(body?.title, 120, "");

    const ai = getGeminiServerClient();

    const encoder = new TextEncoder();

    const readable = new ReadableStream({
      async start(controller) {
        const sendEvent = (payload: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        };

        try {
          sendEvent({
            type: "status",
            text: "Connecting to Kino AI screenwriter...",
          });

          const stream = await ai.interactions.create({
            model: "gemini-helium",
            stream: true,
            store: false,
            generation_config: {
              thinking_level: "medium",
            },
            system_instruction: `You are Kino, an acclaimed indie screenwriter and commercial director.
Write clean, shoot-ready, emotionally compelling scripts formatted with REAL line breaks so a filmmaker can scan them instantly on set and read dialogue smoothly on a teleprompter.

STRICT OUTPUT FORMAT (follow this exact layout, with blank lines between every section — NEVER put everything on one line):
TITLE: <punchy film title>
LOGLINE: <one vivid sentence>
---
[SCENE 1 — INT./EXT. SPECIFIC LOCATION — DAY / GOLDEN HOUR / NIGHT / INDOOR]

Visual: <concise camera framing, lighting, and movement>
Sound: <crisp ambient audio / SFX cues>

SPEAKER (VO): <natural spoken lines that flow well out loud>

[SCENE 2 — INT./EXT. SPECIFIC LOCATION — TIME OF DAY]

Visual: ...
Sound: ...

SPEAKER (VO): ...

Rules:
- Always write 3 to 5 crisp, filmable scenes tailored to the requested runtime.
- Put a blank line between every scene, and put Visual:, Sound:, and SPEAKER (VO): on their own separate lines.
- Do NOT wrap the output in markdown code fences or JSON.
- Mirror the language of the user's idea unless another language is specified.`,
            input: `Write a complete, cleanly formatted script for this brief:

Idea / Brief: ${idea}
${currentTitle ? `Working Title: ${currentTitle}` : ""}
Format: ${format}
Target Runtime: ${duration}
Tone / Visual Vibe: ${tone}
Language: ${language}
Camera Profile: ${cameraProfile}`,
          });

          let fullRaw = "";
          let receivedThought = false;
          let startedWriting = false;

          for await (const event of stream) {
            if (event.event_type === "step.delta") {
              const delta = event.delta as { type?: string; text?: string };

              const thoughtChunk = extractThoughtText(delta);
              if (thoughtChunk) {
                receivedThought = true;
                sendEvent({ type: "thought", text: thoughtChunk });
                continue;
              }

              if (delta.type === "text" && delta.text) {
                if (!startedWriting) {
                  startedWriting = true;
                  sendEvent({
                    type: "status",
                    text: "Writing formatted screenplay live...",
                  });
                }
                fullRaw += delta.text;
                sendEvent({ type: "text", text: delta.text });
              }
            } else if (event.event_type === "step.start") {
              const step = (event as { step?: { type?: string } }).step;
              if (step?.type === "thought" && !receivedThought) {
                sendEvent({
                  type: "status",
                  text: "Thinking through story arc, pacing & visual beats...",
                });
              }
            }
          }

          // Parse TITLE / LOGLINE / formatted script cleanly at the end
          const cleaned = fullRaw.replace(/^```[a-z]*\n?/i, "").replace(/```$/i, "").trim();
          const titleMatch = cleaned.match(/^TITLE:\s*(.+)$/im);
          const loglineMatch = cleaned.match(/^LOGLINE:\s*(.+)$/im);

          let scriptBody = cleaned;
          const dividerIdx = cleaned.indexOf("\n---");
          if (dividerIdx !== -1) {
            scriptBody = cleaned.slice(dividerIdx + 4).replace(/^-+\s*/, "").trim();
          } else {
            scriptBody = cleaned
              .replace(/^TITLE:.*$/im, "")
              .replace(/^LOGLINE:.*$/im, "")
              .trim();
          }

          const formattedScript = formatScreenplayText(scriptBody);
          const sceneMatches = formattedScript.match(/^\[SCENE\b/gim) || [];
          const words = formattedScript.split(/\s+/).filter(Boolean).length;

          sendEvent({
            type: "done",
            suggestedTitle:
              cleanStr(titleMatch?.[1], 120) || currentTitle || "Untitled Film",
            logline: cleanStr(loglineMatch?.[1], 240),
            fullScript: formattedScript,
            estimatedScenes: Math.max(1, sceneMatches.length || 4),
            estimatedDurationSec: Math.max(15, Math.round((words / 135) * 60)),
          });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : "Failed to generate script with AI.";
          sendEvent({ type: "error", error: message });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate script with AI.";
    const status = message.includes("GEMINI_API_KEY") ? 503 : 500;
    return new Response(JSON.stringify({ error: message }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }
}

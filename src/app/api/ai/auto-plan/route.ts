import { NextResponse } from "next/server";
import { getGeminiServerClient } from "@/lib/geminiServer";
import {
  BudgetCategory,
  CameraMovement,
  PrepCategory,
  ShotSize,
  TimeOfDay,
} from "@/lib/types";

const VALID_TIMES: TimeOfDay[] = ["Day", "Golden Hour", "Night", "Indoor"];
const VALID_SIZES: ShotSize[] = [
  "Wide",
  "Medium",
  "Close-Up",
  "Detail",
  "POV",
  "Over-Shoulder",
];
const VALID_MOVEMENTS: CameraMovement[] = [
  "Static",
  "Tripod",
  "Pan / Tilt",
  "Handheld + Gyroflow",
  "Gimbal Push",
  "Tracking",
];
const VALID_PREP_CATEGORIES: PrepCategory[] = [
  "gear",
  "schedule",
  "crew",
  "location",
];
const VALID_BUDGET_CATEGORIES: BudgetCategory[] = [
  "gear",
  "location",
  "props",
  "food",
  "other",
];

function cleanStr(val: unknown, maxLen: number, fallback = ""): string {
  if (typeof val !== "string") return fallback;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function coerceTimeOfDay(val: unknown): TimeOfDay {
  if (typeof val === "string") {
    const lower = val.trim().toLowerCase();
    const match = VALID_TIMES.find((t) => t.toLowerCase() === lower);
    if (match) return match;
    if (lower.includes("gold") || lower.includes("sunset") || lower.includes("dawn")) {
      return "Golden Hour";
    }
    if (lower.includes("night") || lower.includes("dusk")) {
      return "Night";
    }
    if (lower.includes("int") || lower.includes("indoor")) {
      return "Indoor";
    }
  }
  return "Day";
}

function coerceShotSize(val: unknown): ShotSize {
  if (typeof val === "string") {
    const match = VALID_SIZES.find(
      (s) => s.toLowerCase() === val.trim().toLowerCase()
    );
    if (match) return match;
  }
  return "Medium";
}

function coerceMovement(val: unknown): CameraMovement {
  if (typeof val === "string") {
    const match = VALID_MOVEMENTS.find(
      (m) => m.toLowerCase() === val.trim().toLowerCase()
    );
    if (match) return match;
  }
  return "Tripod";
}

function coercePrepCategory(val: unknown): PrepCategory {
  if (typeof val === "string") {
    const match = VALID_PREP_CATEGORIES.find(
      (c) => c === val.trim().toLowerCase()
    );
    if (match) return match;
  }
  return "gear";
}

function coerceBudgetCategory(val: unknown): BudgetCategory {
  if (typeof val === "string") {
    const match = VALID_BUDGET_CATEGORIES.find(
      (c) => c === val.trim().toLowerCase()
    );
    if (match) return match;
  }
  return "other";
}

function coerceHex(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  const normalized = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  if (/^#[0-9A-Fa-f]{6}$/.test(normalized)) {
    return normalized.toUpperCase();
  }
  return null;
}

const STORY_SCHEMA = {
  type: "object",
  properties: {
    logline: { type: "string" },
    targetLut: { type: "string" },
    scenes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          location: { type: "string" },
          timeOfDay: {
            type: "string",
            enum: ["Day", "Golden Hour", "Night", "Indoor"],
          },
          scriptText: { type: "string" },
          notes: { type: "string" },
        },
        required: ["title", "location", "timeOfDay", "scriptText", "notes"],
      },
    },
    shots: {
      type: "array",
      items: {
        type: "object",
        properties: {
          sceneIndex: { type: "integer" },
          description: { type: "string" },
          shotSize: {
            type: "string",
            enum: [
              "Wide",
              "Medium",
              "Close-Up",
              "Detail",
              "POV",
              "Over-Shoulder",
            ],
          },
          movement: {
            type: "string",
            enum: [
              "Static",
              "Tripod",
              "Pan / Tilt",
              "Handheld + Gyroflow",
              "Gimbal Push",
              "Tracking",
            ],
          },
          lens: { type: "string" },
          cameraSettings: { type: "string" },
          durationSec: { type: "integer" },
        },
        required: [
          "sceneIndex",
          "description",
          "shotSize",
          "movement",
          "lens",
          "cameraSettings",
          "durationSec",
        ],
      },
    },
  },
  required: ["logline", "targetLut", "scenes", "shots"],
};

const PRODUCTION_SCHEMA = {
  type: "object",
  properties: {
    colorPalette: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          hex: { type: "string" },
        },
        required: ["name", "hex"],
      },
    },
    moodIdeas: {
      type: "array",
      items: {
        type: "object",
        properties: {
          sceneIndex: { type: "integer" },
          caption: { type: "string" },
          vibeTag: { type: "string" },
        },
        required: ["sceneIndex", "caption", "vibeTag"],
      },
    },
    prepItems: {
      type: "array",
      items: {
        type: "object",
        properties: {
          category: {
            type: "string",
            enum: ["gear", "schedule", "crew", "location"],
          },
          title: { type: "string" },
          detail: { type: "string" },
          timeSlot: { type: "string" },
        },
        required: ["category", "title", "detail", "timeSlot"],
      },
    },
    budgetCap: { type: "integer" },
    budgetItems: {
      type: "array",
      items: {
        type: "object",
        properties: {
          category: {
            type: "string",
            enum: ["gear", "location", "props", "food", "other"],
          },
          title: { type: "string" },
          estimated: { type: "number" },
          notes: { type: "string" },
        },
        required: ["category", "title", "estimated", "notes"],
      },
    },
  },
  required: [
    "colorPalette",
    "moodIdeas",
    "prepItems",
    "budgetCap",
    "budgetItems",
  ],
};

async function runParallelAutoPlan(
  script: string,
  cameraProfile: string,
  title: string,
  onProgress?: (track: "story" | "production", message: string) => void
) {
  const ai = getGeminiServerClient();

  // Track A: Fast Story, Scenes & Camera Shot List
  const storyPromise = ai.interactions
    .create({
      model: "gemini-helium",
      store: false,
      generation_config: { thinking_level: "low" },
      system_instruction:
        "You are an experienced indie film DP and 1st AD. Be crisp, punchy, and practical for a solo filmmaker or small crew.",
      input: `Film Title: ${title}
Default Camera Profile: ${cameraProfile}

Script:
${script}

Return concise JSON:
1. A punchy 1-sentence logline and a short target LUT / look label.
2. Chronological scenes extracted from the script (keep scriptText to the key lines/beats of that scene, max 2-4 sentences each, and notes concise).
3. Practical shots for each scene (2 to 3 crisp shots per scene referencing 0-based sceneIndex).`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: STORY_SCHEMA,
      },
    })
    .then((res) => {
      onProgress?.(
        "story",
        "Scenes & Shot List mapped! Wrapping up Palette, Prep & Budget..."
      );
      return res;
    });

  // Track B: Fast Color Palette, Moodboard Notes, Shoot Prep & Starter Budget
  const productionPromise = ai.interactions
    .create({
      model: "gemini-helium",
      store: false,
      generation_config: { thinking_level: "low" },
      system_instruction:
        "You are an indie film producer and colorist helping a 1-5 person crew prepare a micro-budget shoot. Keep entries short, practical, and grounded in the script. Never invent URLs.",
      input: `Film Title: ${title}
Default Camera Profile: ${cameraProfile}

Script:
${script}

Return concise JSON:
1. A 5-swatch film color palette (valid 6-digit #RRGGBB hex codes with evocative short names).
2. 4 to 5 visual moodboard direction notes (lighting, lens texture, framing, wardrobe; use sceneIndex = -1 for overall film look or 0-based scene index).
3. A practical Shoot Prep checklist across gear, schedule (timeSlot like "06:30"), crew roles, and location notes (8 to 11 concise items).
4. A realistic micro-budget cap (USD integer) and 5 to 7 starter budget line items.`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: PRODUCTION_SCHEMA,
      },
    })
    .then((res) => {
      onProgress?.(
        "production",
        "Palette, Prep & Budget ready! Finishing Scenes & Shots..."
      );
      return res;
    });

  const [storyRes, prodRes] = await Promise.all([
    storyPromise,
    productionPromise,
  ]);

  const storyRaw = storyRes.output_text?.trim();
  const prodRaw = prodRes.output_text?.trim();

  if (!storyRaw) {
    throw new Error("AI returned an empty scene breakdown. Please try again.");
  }

  let storyParsed: {
    logline?: unknown;
    targetLut?: unknown;
    scenes?: Array<Record<string, unknown>>;
    shots?: Array<Record<string, unknown>>;
  };

  try {
    storyParsed = JSON.parse(storyRaw);
  } catch {
    throw new Error("AI returned malformed scene data. Please try Auto-Plan again.");
  }

  let prodParsed: {
    colorPalette?: Array<Record<string, unknown>>;
    moodIdeas?: Array<Record<string, unknown>>;
    prepItems?: Array<Record<string, unknown>>;
    budgetCap?: unknown;
    budgetItems?: Array<Record<string, unknown>>;
  } = {};

  if (prodRaw) {
    try {
      prodParsed = JSON.parse(prodRaw);
    } catch {
      prodParsed = {};
    }
  }

  const logline = cleanStr(storyParsed.logline, 240);
  const targetLut = cleanStr(storyParsed.targetLut, 100);

  const scenes = (Array.isArray(storyParsed.scenes) ? storyParsed.scenes : [])
    .slice(0, 20)
    .map((sc, idx) => ({
      title: cleanStr(sc.title, 120, `Scene ${idx + 1}`),
      location: cleanStr(sc.location, 120, "Location"),
      timeOfDay: coerceTimeOfDay(sc.timeOfDay),
      scriptText: cleanStr(sc.scriptText, 4000),
      notes: cleanStr(sc.notes, 600),
    }));

  const shots = (Array.isArray(storyParsed.shots) ? storyParsed.shots : [])
    .slice(0, 60)
    .map((sh) => {
      const idx =
        typeof sh.sceneIndex === "number" &&
        Number.isInteger(sh.sceneIndex) &&
        sh.sceneIndex >= 0 &&
        sh.sceneIndex < scenes.length
          ? sh.sceneIndex
          : 0;
      const rawDur =
        typeof sh.durationSec === "number" && Number.isFinite(sh.durationSec)
          ? Math.round(sh.durationSec)
          : 4;
      return {
        sceneIndex: idx,
        description: cleanStr(sh.description, 320),
        shotSize: coerceShotSize(sh.shotSize),
        movement: coerceMovement(sh.movement),
        lens: cleanStr(sh.lens, 40, "35mm"),
        cameraSettings: cleanStr(sh.cameraSettings, 100, cameraProfile),
        durationSec: Math.min(Math.max(rawDur, 1), 120),
      };
    })
    .filter((sh) => sh.description.length > 0);

  const colorPalette = (
    Array.isArray(prodParsed.colorPalette) ? prodParsed.colorPalette : []
  )
    .slice(0, 8)
    .map((sw) => {
      const hex = coerceHex(sw.hex);
      if (!hex) return null;
      return {
        name: cleanStr(sw.name, 48, hex),
        hex,
      };
    })
    .filter((sw): sw is { name: string; hex: string } => sw !== null);

  const moodIdeas = (
    Array.isArray(prodParsed.moodIdeas) ? prodParsed.moodIdeas : []
  )
    .slice(0, 10)
    .map((m) => {
      const sceneIdx =
        typeof m.sceneIndex === "number" &&
        Number.isInteger(m.sceneIndex) &&
        m.sceneIndex >= 0 &&
        m.sceneIndex < scenes.length
          ? m.sceneIndex
          : -1;
      return {
        sceneIndex: sceneIdx,
        caption: cleanStr(m.caption, 240),
        vibeTag: cleanStr(m.vibeTag, 32, "Look"),
      };
    })
    .filter((m) => m.caption.length > 0);

  const prepItems = (
    Array.isArray(prodParsed.prepItems) ? prodParsed.prepItems : []
  )
    .slice(0, 24)
    .map((item) => ({
      category: coercePrepCategory(item.category),
      title: cleanStr(item.title, 120),
      detail: cleanStr(item.detail, 240),
      timeSlot: cleanStr(item.timeSlot, 32),
    }))
    .filter((item) => item.title.length > 0);

  const budgetItems = (
    Array.isArray(prodParsed.budgetItems) ? prodParsed.budgetItems : []
  )
    .slice(0, 16)
    .map((item) => {
      const rawEst =
        typeof item.estimated === "number" && Number.isFinite(item.estimated)
          ? Math.round(item.estimated)
          : 0;
      return {
        category: coerceBudgetCategory(item.category),
        title: cleanStr(item.title, 120),
        estimated: Math.min(Math.max(rawEst, 0), 1_000_000),
        notes: cleanStr(item.notes, 200),
      };
    })
    .filter((item) => item.title.length > 0);

  const totalEstimated = budgetItems.reduce((sum, b) => sum + b.estimated, 0);
  const rawCap =
    typeof prodParsed.budgetCap === "number" &&
    Number.isFinite(prodParsed.budgetCap)
      ? Math.round(prodParsed.budgetCap)
      : totalEstimated;
  const budgetCap = Math.min(
    Math.max(rawCap, totalEstimated, 0),
    1_000_000
  );

  return {
    logline,
    targetLut,
    scenes,
    shots,
    colorPalette,
    moodIdeas,
    prepItems,
    budgetCap,
    budgetItems,
  };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      script?: unknown;
      cameraProfile?: unknown;
      title?: unknown;
      stream?: unknown;
    };

    if (typeof body?.script !== "string" || !body.script.trim()) {
      return NextResponse.json(
        { error: "Please write or paste a script before running Auto-Plan Shoot." },
        { status: 400 }
      );
    }

    const script = body.script.trim();
    if (script.length > 25000) {
      return NextResponse.json(
        { error: "Script is too long (maximum 25,000 characters for Auto-Plan)." },
        { status: 400 }
      );
    }

    const cameraProfile = cleanStr(body.cameraProfile, 120, "4K 24p · 1/50");
    const title = cleanStr(body.title, 120, "Indie Short");
    const wantsStream =
      body.stream === true ||
      (req.headers.get("accept") || "").includes("text/event-stream");

    if (!wantsStream) {
      const data = await runParallelAutoPlan(script, cameraProfile, title);
      return NextResponse.json(data);
    }

    // Fast SSE mode: streams live parallel track completion milestones
    const encoder = new TextEncoder();
    const sse = new ReadableStream({
      async start(controller) {
        const send = (payload: Record<string, unknown>) => {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
          );
        };

        try {
          send({
            type: "progress",
            track: "start",
            message:
              "Capy is running Scenes & Shots + Look, Prep & Budget in parallel...",
          });

          const data = await runParallelAutoPlan(
            script,
            cameraProfile,
            title,
            (track, message) => {
              send({ type: "progress", track, message });
            }
          );

          send({ type: "done", data });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : "Failed to run Auto-Plan Shoot.";
          send({ type: "error", error: message });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(sse, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to run Auto-Plan Shoot.";
    const status = message.includes("GEMINI_API_KEY") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

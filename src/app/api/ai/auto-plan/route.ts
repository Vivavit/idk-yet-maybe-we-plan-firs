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

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      script?: unknown;
      cameraProfile?: unknown;
      title?: unknown;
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

    const ai = getGeminiServerClient();

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      store: false,
      system_instruction:
        "You are an experienced indie film producer, DP, and 1st AD helping a solo filmmaker or 2-5 person crew turn a full script into a complete, practical pre-production plan. Keep every section concise, realistic for a micro-budget shoot, and directly grounded in the script. Never invent URLs.",
      input: `Film Title: ${title}
Default Camera Profile: ${cameraProfile}

Full Script:
${script}

Generate a complete, ready-to-shoot pre-production package:
1. A punchy 1-sentence logline and a short target LUT / visual look label.
2. Chronological scenes extracted from the script.
3. Practical shots for each scene (2 to 4 strong shots per scene, referencing 0-based sceneIndex).
4. A 5-swatch film color palette (valid 6-digit #RRGGBB hex codes with evocative names).
5. 4 to 6 visual moodboard direction notes (lighting, lens texture, framing, wardrobe, or reference ideas; use sceneIndex = -1 for general film look or 0-based sceneIndex for a specific scene).
6. A practical Shoot Prep checklist across gear, schedule (call sheet blocks with timeSlot like "06:30"), crew roles, and location notes (8 to 14 total items).
7. A realistic micro-budget cap (USD integer) and 5 to 8 starter budget line items covering gear, location, props, food, or other.`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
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
            "logline",
            "targetLut",
            "scenes",
            "shots",
            "colorPalette",
            "moodIdeas",
            "prepItems",
            "budgetCap",
            "budgetItems",
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return NextResponse.json(
        { error: "AI returned an empty response. Please try again." },
        { status: 502 }
      );
    }

    let parsed: {
      logline?: unknown;
      targetLut?: unknown;
      scenes?: Array<Record<string, unknown>>;
      shots?: Array<Record<string, unknown>>;
      colorPalette?: Array<Record<string, unknown>>;
      moodIdeas?: Array<Record<string, unknown>>;
      prepItems?: Array<Record<string, unknown>>;
      budgetCap?: unknown;
      budgetItems?: Array<Record<string, unknown>>;
    };

    try {
      parsed = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "AI returned malformed JSON. Please try Auto-Plan again." },
        { status: 502 }
      );
    }

    const logline = cleanStr(parsed.logline, 240);
    const targetLut = cleanStr(parsed.targetLut, 100);

    const scenes = (Array.isArray(parsed.scenes) ? parsed.scenes : [])
      .slice(0, 20)
      .map((sc, idx) => ({
        title: cleanStr(sc.title, 120, `Scene ${idx + 1}`),
        location: cleanStr(sc.location, 120, "Location"),
        timeOfDay: coerceTimeOfDay(sc.timeOfDay),
        scriptText: cleanStr(sc.scriptText, 4000),
        notes: cleanStr(sc.notes, 600),
      }));

    const shots = (Array.isArray(parsed.shots) ? parsed.shots : [])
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
      Array.isArray(parsed.colorPalette) ? parsed.colorPalette : []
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

    const moodIdeas = (Array.isArray(parsed.moodIdeas) ? parsed.moodIdeas : [])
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

    const prepItems = (Array.isArray(parsed.prepItems) ? parsed.prepItems : [])
      .slice(0, 24)
      .map((item) => ({
        category: coercePrepCategory(item.category),
        title: cleanStr(item.title, 120),
        detail: cleanStr(item.detail, 240),
        timeSlot: cleanStr(item.timeSlot, 32),
      }))
      .filter((item) => item.title.length > 0);

    const budgetItems = (
      Array.isArray(parsed.budgetItems) ? parsed.budgetItems : []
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
      typeof parsed.budgetCap === "number" && Number.isFinite(parsed.budgetCap)
        ? Math.round(parsed.budgetCap)
        : totalEstimated;
    const budgetCap = Math.min(
      Math.max(rawCap, totalEstimated, 0),
      1_000_000
    );

    return NextResponse.json({
      logline,
      targetLut,
      scenes,
      shots,
      colorPalette,
      moodIdeas,
      prepItems,
      budgetCap,
      budgetItems,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to run Auto-Plan Shoot.";
    const status = message.includes("GEMINI_API_KEY") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

import { NextResponse } from "next/server";
import { getGeminiServerClient } from "@/lib/geminiServer";
import { CameraMovement, ShotSize, TimeOfDay } from "@/lib/types";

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

function coerceTimeOfDay(val: unknown): TimeOfDay {
  if (typeof val === "string") {
    const match = VALID_TIMES.find(
      (t) => t.toLowerCase() === val.trim().toLowerCase()
    );
    if (match) return match;
    if (val.toLowerCase().includes("gold") || val.toLowerCase().includes("sunset") || val.toLowerCase().includes("dawn")) {
      return "Golden Hour";
    }
    if (val.toLowerCase().includes("night") || val.toLowerCase().includes("dusk")) {
      return "Night";
    }
    if (val.toLowerCase().includes("int") || val.toLowerCase().includes("indoor")) {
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

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      script?: unknown;
      cameraProfile?: unknown;
      title?: unknown;
    };

    if (typeof body?.script !== "string" || !body.script.trim()) {
      return NextResponse.json(
        { error: "Please write or paste a script before running AI Breakdown." },
        { status: 400 }
      );
    }

    const script = body.script.trim();
    if (script.length > 25000) {
      return NextResponse.json(
        { error: "Script is too long (maximum 25,000 characters per breakdown)." },
        { status: 400 }
      );
    }

    const cameraProfile =
      typeof body.cameraProfile === "string" && body.cameraProfile.trim()
        ? body.cameraProfile.trim().slice(0, 120)
        : "4K 24p · 1/50";
    const title =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim().slice(0, 120)
        : "Indie Short";

    const ai = getGeminiServerClient();

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      store: false,
      system_instruction:
        "You are an experienced indie director of photography and 1st AD helping a solo filmmaker or 2-5 person crew break a script into practical, shootable scenes and an actionable shot list. Keep descriptions concise, visual, and grounded in real small-crew camera gear.",
      input: `Film Title: ${title}\nDefault Camera Profile: ${cameraProfile}\n\nFull Script:\n${script}\n\nBreak this script into chronological scenes and practical shots for each scene. Every shot must reference a valid sceneIndex (0-based). Aim for 2 to 4 strong, purposeful shots per scene.`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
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
          required: ["scenes", "shots"],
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

    const parsed = JSON.parse(rawText) as {
      scenes?: Array<Record<string, unknown>>;
      shots?: Array<Record<string, unknown>>;
    };

    const scenes = (parsed.scenes || []).slice(0, 20).map((sc, idx) => ({
      title:
        typeof sc.title === "string" && sc.title.trim()
          ? sc.title.trim()
          : `Scene ${idx + 1}`,
      location:
        typeof sc.location === "string" ? sc.location.trim() : "Location",
      timeOfDay: coerceTimeOfDay(sc.timeOfDay),
      scriptText: typeof sc.scriptText === "string" ? sc.scriptText.trim() : "",
      notes: typeof sc.notes === "string" ? sc.notes.trim() : "",
    }));

    const shots = (parsed.shots || [])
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
          description:
            typeof sh.description === "string" ? sh.description.trim() : "",
          shotSize: coerceShotSize(sh.shotSize),
          movement: coerceMovement(sh.movement),
          lens:
            typeof sh.lens === "string" && sh.lens.trim()
              ? sh.lens.trim()
              : "35mm",
          cameraSettings:
            typeof sh.cameraSettings === "string" && sh.cameraSettings.trim()
              ? sh.cameraSettings.trim()
              : cameraProfile,
          durationSec: Math.min(Math.max(rawDur, 1), 120),
        };
      })
      .filter((sh) => sh.description.length > 0);

    return NextResponse.json({ scenes, shots });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate AI breakdown.";
    const status = message.includes("GEMINI_API_KEY") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

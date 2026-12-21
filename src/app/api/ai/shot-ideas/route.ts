import { NextResponse } from "next/server";
import { getGeminiServerClient } from "@/lib/geminiServer";
import { CameraMovement, ShotSize } from "@/lib/types";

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

function coerceShotSize(val: unknown): ShotSize {
  if (typeof val === "string") {
    const found = VALID_SIZES.find(
      (s) => s.toLowerCase() === val.trim().toLowerCase()
    );
    if (found) return found;
  }
  return "Medium";
}

function coerceMovement(val: unknown): CameraMovement {
  if (typeof val === "string") {
    const found = VALID_MOVEMENTS.find(
      (m) => m.toLowerCase() === val.trim().toLowerCase()
    );
    if (found) return found;
  }
  return "Tripod";
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      sceneTitle?: unknown;
      location?: unknown;
      timeOfDay?: unknown;
      scriptText?: unknown;
      notes?: unknown;
      cameraProfile?: unknown;
      existingShots?: unknown;
    };

    const sceneTitle =
      typeof body?.sceneTitle === "string" && body.sceneTitle.trim()
        ? body.sceneTitle.trim().slice(0, 140)
        : "Untitled Scene";
    const location =
      typeof body?.location === "string" ? body.location.trim().slice(0, 140) : "";
    const timeOfDay =
      typeof body?.timeOfDay === "string" ? body.timeOfDay.trim().slice(0, 40) : "Day";
    const scriptText =
      typeof body?.scriptText === "string" ? body.scriptText.trim().slice(0, 6000) : "";
    const notes =
      typeof body?.notes === "string" ? body.notes.trim().slice(0, 2000) : "";
    const cameraProfile =
      typeof body?.cameraProfile === "string" && body.cameraProfile.trim()
        ? body.cameraProfile.trim().slice(0, 120)
        : "4K 24p · 1/50";
    const existingShots = Array.isArray(body?.existingShots)
      ? body.existingShots
          .filter((s): s is string => typeof s === "string")
          .slice(0, 15)
      : [];

    const ai = getGeminiServerClient();

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      store: false,
      system_instruction:
        "You are an indie cinematographer suggesting practical, visually varied camera setups for a solo filmmaker or small 2-5 person crew. Propose 3 to 5 distinct shots that complement existing coverage without repeating them.",
      input: [
        `Scene: ${sceneTitle}`,
        `Location: ${location || "Not specified"}`,
        `Time of Day: ${timeOfDay}`,
        `Camera Profile: ${cameraProfile}`,
        scriptText ? `Scene Beats & Dialogue:\n${scriptText}` : "",
        notes ? `Director/Lighting Notes:\n${notes}` : "",
        existingShots.length > 0
          ? `Already Planned Shots (do not duplicate):\n- ${existingShots.join("\n- ")}`
          : "",
        "Suggest 4 complementary, filmable shots with framing, camera movement, lens choice, camera settings, and estimated duration in seconds.",
      ]
        .filter(Boolean)
        .join("\n\n"),
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            shots: {
              type: "array",
              items: {
                type: "object",
                properties: {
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
          required: ["shots"],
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
      shots?: Array<Record<string, unknown>>;
    };

    const shots = (parsed.shots || [])
      .slice(0, 6)
      .map((sh) => {
        const rawDur =
          typeof sh.durationSec === "number" && Number.isFinite(sh.durationSec)
            ? Math.round(sh.durationSec)
            : 4;
        return {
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

    return NextResponse.json({ shots });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate shot ideas.";
    const status = message.includes("GEMINI_API_KEY") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

import { NextResponse } from "next/server";
import { getGeminiServerClient } from "@/lib/geminiServer";
import { StampId, VALID_STAMP_IDS } from "@/lib/storyboardStamps";

type BgMood = "paper" | "day" | "golden" | "night" | "indoor";
type ShapeType = "line" | "rect" | "ellipse" | "arrow" | "polyline" | "text";

const VALID_BGS: BgMood[] = ["paper", "day", "golden", "night", "indoor"];
const VALID_SHAPES: ShapeType[] = [
  "line",
  "rect",
  "ellipse",
  "arrow",
  "polyline",
  "text",
];

function clamp(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function cleanColor(val: unknown, fallback = "#18181B"): string {
  if (typeof val === "string") {
    const t = val.trim();
    if (/^#[0-9A-Fa-f]{6}$/.test(t)) return t.toUpperCase();
  }
  return fallback;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      prompt?: unknown;
      shotSize?: unknown;
      movement?: unknown;
      lens?: unknown;
      location?: unknown;
      timeOfDay?: unknown;
    };

    const prompt =
      typeof body?.prompt === "string" ? body.prompt.trim().slice(0, 600) : "";
    if (!prompt) {
      return NextResponse.json(
        { error: "Describe what you want AI to sketch in the frame." },
        { status: 400 }
      );
    }

    const shotSize =
      typeof body?.shotSize === "string" ? body.shotSize.trim().slice(0, 40) : "";
    const movement =
      typeof body?.movement === "string" ? body.movement.trim().slice(0, 50) : "";
    const lens =
      typeof body?.lens === "string" ? body.lens.trim().slice(0, 30) : "";
    const location =
      typeof body?.location === "string" ? body.location.trim().slice(0, 100) : "";
    const timeOfDay =
      typeof body?.timeOfDay === "string" ? body.timeOfDay.trim().slice(0, 40) : "";

    const ai = getGeminiServerClient();

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      store: false,
      system_instruction:
        "You are a film storyboard artist drawing clean, expressive black-and-accent storyboard frames onto a 960x540 (16:9) HTML5 canvas. Compose strong cinematography using Rule of Thirds (x=320 or 640, y=180 or 360). Use the available stamps for people, cute animals (capybara, cat, cat-walk), and major props so the filmmaker can drag/adjust them afterward, AND sketch architectural background lines, perspective lines, ground planes, lighting beams, and red (#D1493F) camera motion arrows using shapes. Keep drawings clean, readable, and visually balanced (12 to 28 shapes + 1 to 6 stamps).",
      input: [
        `Canvas Size: 960 x 540 pixels (origin 0,0 is top-left).`,
        `Shot Description: ${prompt}`,
        shotSize ? `Shot Size: ${shotSize}` : "",
        movement ? `Camera Movement: ${movement}` : "",
        lens ? `Lens: ${lens}` : "",
        location ? `Location: ${location}` : "",
        timeOfDay ? `Time of Day: ${timeOfDay}` : "",
        `Available editable stamps (use exact stampId): ${VALID_STAMP_IDS.join(", ")}`,
        `Guidelines:
- Choose background mood ("paper", "day", "golden", "night", or "indoor") and optional horizonY (e.g. 320 for wide shot, 0 for close-up).
- Use stamps for actors/animals/key objects with realistic scale (0.7 for wide distant figure, 1.2 for medium, 2.0-2.4 for close-up portrait/face).
- Use shapes for environment depth (buildings, room walls, doorway, rooftop railing, floor perspective lines, clouds, shadows, key-light rays) and red (#D1493F) motion arrows showing subject or camera movement.
- Use short uppercase labels (1-3 words max, e.g., "PUSH IN", "PAN RIGHT", "KEY LIGHT") only where helpful.`,
      ]
        .filter(Boolean)
        .join("\n"),
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            background: {
              type: "string",
              enum: ["paper", "day", "golden", "night", "indoor"],
            },
            horizonY: { type: "number" },
            shapes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  type: {
                    type: "string",
                    enum: ["line", "rect", "ellipse", "arrow", "polyline", "text"],
                  },
                  x1: { type: "number" },
                  y1: { type: "number" },
                  x2: { type: "number" },
                  y2: { type: "number" },
                  points: {
                    type: "array",
                    items: {
                      type: "array",
                      items: { type: "number" },
                    },
                  },
                  text: { type: "string" },
                  stroke: { type: "string" },
                  fill: { type: "string" },
                  opacity: { type: "number" },
                  lineWidth: { type: "number" },
                  dashed: { type: "boolean" },
                },
                required: ["type"],
              },
            },
            stamps: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  stampId: {
                    type: "string",
                    enum: VALID_STAMP_IDS,
                  },
                  x: { type: "number" },
                  y: { type: "number" },
                  scale: { type: "number" },
                  flipX: { type: "boolean" },
                },
                required: ["stampId", "x", "y", "scale"],
              },
            },
          },
          required: ["background", "shapes", "stamps"],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return NextResponse.json(
        { error: "AI returned an empty sketch. Please try again." },
        { status: 502 }
      );
    }

    let parsed: {
      background?: unknown;
      horizonY?: unknown;
      shapes?: Array<Record<string, unknown>>;
      stamps?: Array<Record<string, unknown>>;
    };

    try {
      parsed = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "AI returned malformed sketch data. Please try again." },
        { status: 502 }
      );
    }

    const background: BgMood = VALID_BGS.includes(parsed.background as BgMood)
      ? (parsed.background as BgMood)
      : "paper";
    const horizonY = clamp(parsed.horizonY, 0, 540, 0);

    const shapes = (Array.isArray(parsed.shapes) ? parsed.shapes : [])
      .slice(0, 45)
      .filter((s) => VALID_SHAPES.includes(s.type as ShapeType))
      .map((s) => {
        const rawPoints = Array.isArray(s.points)
          ? s.points
              .slice(0, 24)
              .filter(
                (pt): pt is number[] =>
                  Array.isArray(pt) &&
                  pt.length >= 2 &&
                  typeof pt[0] === "number" &&
                  typeof pt[1] === "number"
              )
              .map((pt) => [clamp(pt[0], 0, 960, 0), clamp(pt[1], 0, 540, 0)])
          : undefined;

        return {
          type: s.type as ShapeType,
          x1: clamp(s.x1, 0, 960, 0),
          y1: clamp(s.y1, 0, 540, 0),
          x2: clamp(s.x2, 0, 960, 100),
          y2: clamp(s.y2, 0, 540, 100),
          points: rawPoints,
          text:
            typeof s.text === "string" ? s.text.trim().slice(0, 40) : undefined,
          stroke: cleanColor(s.stroke, "#18181B"),
          fill:
            typeof s.fill === "string" && /^#[0-9A-Fa-f]{6}$/.test(s.fill.trim())
              ? s.fill.trim().toUpperCase()
              : undefined,
          opacity: clamp(s.opacity, 0.08, 1, 1),
          lineWidth: clamp(s.lineWidth, 1, 10, 3),
          dashed: Boolean(s.dashed),
        };
      });

    const stamps = (Array.isArray(parsed.stamps) ? parsed.stamps : [])
      .slice(0, 10)
      .filter((st) => VALID_STAMP_IDS.includes(st.stampId as StampId))
      .map((st) => ({
        stampId: st.stampId as StampId,
        x: clamp(st.x, 60, 900, 480),
        y: clamp(st.y, 60, 480, 300),
        scale: clamp(st.scale, 0.45, 2.8, 1.15),
        flipX: Boolean(st.flipX),
      }));

    return NextResponse.json({
      background,
      horizonY,
      shapes,
      stamps,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate AI storyboard sketch.";
    const status = message.includes("GEMINI_API_KEY") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

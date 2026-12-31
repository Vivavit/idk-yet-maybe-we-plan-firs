export type StampId =
  | "capybara"
  | "cat"
  | "cat-walk"
  | "person-stand"
  | "person-walk"
  | "person-sit"
  | "portrait"
  | "two-people"
  | "camera"
  | "sun-light"
  | "tree"
  | "table-coffee"
  | "car"
  | "window"
  | "fp-camera"
  | "fp-actor"
  | "fp-keylight"
  | "fp-rimlight"
  | "fp-axis"
  | "fp-window"
  | "fp-dolly";

export type StampCategory = "animals" | "people" | "props" | "floorplan";

export interface StampTemplate {
  id: StampId;
  label: string;
  category: StampCategory;
  defaultScale: number;
  /** Preview SVG inner markup in 0 0 100 100 viewBox for crisp drag-tray thumbnails */
  previewPath: string;
}

export interface PlacedStamp {
  uid: string;
  stampId: StampId;
  /** Center X in 960x540 canvas coordinates */
  x: number;
  /** Center Y in 960x540 canvas coordinates */
  y: number;
  /** Scale multiplier where 1 = ~140px tall */
  scale: number;
  flipX: boolean;
  /** Clockwise rotation in degrees (great for floor plan cameras & lights) */
  rotation?: number;
  color: string;
}

export const STAMP_TEMPLATES: StampTemplate[] = [
  // Cute Animals
  {
    id: "capybara",
    label: "Capybara",
    category: "animals",
    defaultScale: 1.0,
    previewPath:
      '<ellipse cx="50" cy="64" rx="28" ry="18" fill="#C69265" stroke="#3B2415" stroke-width="3"/><rect x="26" y="31" width="44" height="30" rx="14" fill="#CE9B6E" stroke="#3B2415" stroke-width="3"/><circle cx="30" cy="34" r="5" fill="#9E6B42" stroke="#3B2415" stroke-width="2.5"/><circle cx="66" cy="34" r="5" fill="#9E6B42" stroke="#3B2415" stroke-width="2.5"/><circle cx="40" cy="45" r="2.6" fill="#2C1B11"/><circle cx="56" cy="45" r="2.6" fill="#2C1B11"/><ellipse cx="48" cy="51" rx="4.5" ry="3" fill="#4A2E1A"/><circle cx="48" cy="22" r="7.5" fill="#F59E0B" stroke="#3B2415" stroke-width="2.2"/><path d="M49 14 C53 10 58 11 58 15 C54 17 51 16 49 14Z" fill="#34D399"/>',
  },
  {
    id: "cat",
    label: "Cat (Sitting)",
    category: "animals",
    defaultScale: 0.9,
    previewPath:
      '<path d="M68 74 C78 72 82 62 77 54" fill="none" stroke="#DDA16E" stroke-width="6" stroke-linecap="round"/><ellipse cx="50" cy="67" rx="22" ry="16" fill="#FFF7EE" stroke="#3B271D" stroke-width="3"/><path d="M30 42 L26 22 L42 32 Z" fill="#E5A872" stroke="#3B271D" stroke-width="3" stroke-linejoin="round"/><path d="M70 42 L74 22 L58 32 Z" fill="#E5A872" stroke="#3B271D" stroke-width="3" stroke-linejoin="round"/><ellipse cx="50" cy="47" rx="22" ry="18" fill="#FFFBF5" stroke="#3B271D" stroke-width="3"/><circle cx="41" cy="46" r="2.8" fill="#3B271D"/><circle cx="59" cy="46" r="2.8" fill="#3B271D"/><path d="M47 51 L53 51 L50 54 Z" fill="#F472B6"/><path d="M45 56 Q50 60 55 56" fill="none" stroke="#3B271D" stroke-width="2.3" stroke-linecap="round"/>',
  },
  {
    id: "cat-walk",
    label: "Cat (Walking)",
    category: "animals",
    defaultScale: 0.95,
    previewPath:
      '<path d="M24 54 C14 48 13 34 21 30" fill="none" stroke="#3B271D" stroke-width="4" stroke-linecap="round"/><ellipse cx="48" cy="56" rx="22" ry="12" fill="#FFF7EE" stroke="#3B271D" stroke-width="3"/><path d="M35 66 L32 82 M45 67 L47 82 M58 66 L56 82 M64 65 L69 81" stroke="#3B271D" stroke-width="3.5" stroke-linecap="round"/><circle cx="71" cy="44" r="12" fill="#FFFBF5" stroke="#3B271D" stroke-width="3"/><path d="M64 35 L62 24 L71 32 Z M78 35 L81 24 L72 32 Z" fill="#E5A872" stroke="#3B271D" stroke-width="2.5" stroke-linejoin="round"/><circle cx="75" cy="43" r="2" fill="#3B271D"/>',
  },

  // People & Actors
  {
    id: "person-stand",
    label: "Person (Stand)",
    category: "people",
    defaultScale: 1.25,
    previewPath:
      '<circle cx="50" cy="21" r="10" fill="#FAFAF8" stroke="#18181B" stroke-width="3.2"/><path d="M36 44 C36 34 64 34 64 44 L61 63 L39 63 Z" fill="#E4E4E7" stroke="#18181B" stroke-width="3.2" stroke-linejoin="round"/><path d="M36 42 L28 60 M64 42 L72 60 M44 63 L42 87 M56 63 L58 87" stroke="#18181B" stroke-width="3.5" stroke-linecap="round"/>',
  },
  {
    id: "person-walk",
    label: "Person (Walk)",
    category: "people",
    defaultScale: 1.25,
    previewPath:
      '<circle cx="52" cy="20" r="9.5" fill="#FAFAF8" stroke="#18181B" stroke-width="3.2"/><path d="M44 33 L58 35 L54 60 L42 58 Z" fill="#E4E4E7" stroke="#18181B" stroke-width="3.2" stroke-linejoin="round"/><path d="M46 37 L32 52 M56 38 L68 50 M46 59 L33 85 M53 59 L66 84" stroke="#18181B" stroke-width="3.6" stroke-linecap="round"/>',
  },
  {
    id: "person-sit",
    label: "Person (Sit)",
    category: "people",
    defaultScale: 1.15,
    previewPath:
      '<circle cx="42" cy="24" r="9.5" fill="#FAFAF8" stroke="#18181B" stroke-width="3.2"/><path d="M34 36 L48 36 L50 61 L35 61 Z" fill="#E4E4E7" stroke="#18181B" stroke-width="3.2" stroke-linejoin="round"/><path d="M48 58 L67 60 L70 82 M46 42 L61 50" stroke="#18181B" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 64 L54 64 M32 64 L32 84 M50 64 L50 84" stroke="#71717A" stroke-width="3" stroke-linecap="round"/>',
  },
  {
    id: "portrait",
    label: "Close-Up Face",
    category: "people",
    defaultScale: 1.45,
    previewPath:
      '<path d="M18 90 C20 68 34 62 50 62 C66 62 80 68 82 90" fill="#E4E4E7" stroke="#18181B" stroke-width="3.2"/><ellipse cx="50" cy="40" rx="18" ry="22" fill="#FAFAF8" stroke="#18181B" stroke-width="3.2"/><circle cx="43" cy="38" r="2.2" fill="#18181B"/><circle cx="57" cy="38" r="2.2" fill="#18181B"/><path d="M45 48 Q50 52 55 48" fill="none" stroke="#18181B" stroke-width="2.4" stroke-linecap="round"/>',
  },
  {
    id: "two-people",
    label: "2 Actors (OTS)",
    category: "people",
    defaultScale: 1.35,
    previewPath:
      '<path d="M10 88 C12 65 24 58 38 62 L40 88 Z" fill="#A1A1AA" stroke="#18181B" stroke-width="3"/><circle cx="25" cy="44" r="12" fill="#D4D4D8" stroke="#18181B" stroke-width="3"/><circle cx="71" cy="36" r="11" fill="#FAFAF8" stroke="#18181B" stroke-width="3"/><path d="M55 86 C56 62 64 52 71 52 C79 52 86 62 88 86" fill="#E4E4E7" stroke="#18181B" stroke-width="3"/>',
  },

  // Film Props & Environment
  {
    id: "camera",
    label: "Camera Rig",
    category: "props",
    defaultScale: 0.9,
    previewPath:
      '<rect x="20" y="34" width="44" height="28" rx="6" fill="#27272A" stroke="#18181B" stroke-width="3"/><path d="M64 42 L80 34 L80 62 L64 54 Z" fill="#3F3F46" stroke="#18181B" stroke-width="3" stroke-linejoin="round"/><circle cx="34" cy="26" r="6" fill="#52525B" stroke="#18181B" stroke-width="2.5"/><path d="M42 62 L30 86 M42 62 L54 86 M42 62 L42 86" stroke="#18181B" stroke-width="3" stroke-linecap="round"/>',
  },
  {
    id: "sun-light",
    label: "Sun / Key Light",
    category: "props",
    defaultScale: 0.85,
    previewPath:
      '<circle cx="50" cy="50" r="16" fill="#FDE68A" stroke="#D97706" stroke-width="3.2"/><path d="M50 18 V27 M50 73 V82 M18 50 H27 M73 50 H82 M27 27 L34 34 M66 66 L73 73 M73 27 L66 34 M34 66 L27 73" stroke="#D97706" stroke-width="3.2" stroke-linecap="round"/>',
  },
  {
    id: "tree",
    label: "Tree / Foliage",
    category: "props",
    defaultScale: 1.3,
    previewPath:
      '<path d="M50 56 V86 M50 68 L39 59 M50 64 L61 56" stroke="#78350F" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="36" r="18" fill="#BBF7D0" stroke="#166534" stroke-width="3"/><circle cx="35" cy="46" r="13" fill="#BBF7D0" stroke="#166534" stroke-width="3"/><circle cx="65" cy="46" r="13" fill="#BBF7D0" stroke="#166534" stroke-width="3"/>',
  },
  {
    id: "table-coffee",
    label: "Cafe Table",
    category: "props",
    defaultScale: 1.1,
    previewPath:
      '<rect x="16" y="48" width="68" height="8" rx="3" fill="#D6C7B2" stroke="#18181B" stroke-width="3"/><path d="M26 56 L26 84 M74 56 L74 84" stroke="#18181B" stroke-width="3.5" stroke-linecap="round"/><rect x="40" y="34" width="16" height="14" rx="3" fill="#FAFAF8" stroke="#18181B" stroke-width="2.6"/><path d="M56 37 C61 37 61 45 56 45" fill="none" stroke="#18181B" stroke-width="2.4"/>',
  },
  {
    id: "car",
    label: "Car",
    category: "props",
    defaultScale: 1.35,
    previewPath:
      '<path d="M16 62 L22 44 L40 36 L68 36 L80 48 L88 52 L88 66 L16 66 Z" fill="#E4E4E7" stroke="#18181B" stroke-width="3.2" stroke-linejoin="round"/><circle cx="32" cy="68" r="9" fill="#27272A" stroke="#18181B" stroke-width="2.5"/><circle cx="72" cy="68" r="9" fill="#27272A" stroke="#18181B" stroke-width="2.5"/>',
  },
  {
    id: "window",
    label: "Window Frame",
    category: "props",
    defaultScale: 1.35,
    previewPath:
      '<rect x="18" y="16" width="64" height="68" rx="4" fill="#DBEAFE" fill-opacity="0.55" stroke="#18181B" stroke-width="3.4"/><path d="M50 16 V84 M18 50 H82" stroke="#18181B" stroke-width="3"/>',
  },

  // Overhead Lighting & Camera Floor Plan Templates
  {
    id: "fp-camera",
    label: "Camera + FOV",
    category: "floorplan",
    defaultScale: 1.15,
    previewPath: "",
  },
  {
    id: "fp-actor",
    label: "Actor (Top)",
    category: "floorplan",
    defaultScale: 0.95,
    previewPath: "",
  },
  {
    id: "fp-keylight",
    label: "Key Softbox",
    category: "floorplan",
    defaultScale: 1.1,
    previewPath: "",
  },
  {
    id: "fp-rimlight",
    label: "Rim / Fill Light",
    category: "floorplan",
    defaultScale: 1.0,
    previewPath: "",
  },
  {
    id: "fp-axis",
    label: "180° Line",
    category: "floorplan",
    defaultScale: 1.65,
    previewPath: "",
  },
  {
    id: "fp-window",
    label: "Daylight Window",
    category: "floorplan",
    defaultScale: 1.25,
    previewPath: "",
  },
  {
    id: "fp-dolly",
    label: "Dolly Track",
    category: "floorplan",
    defaultScale: 1.4,
    previewPath: "",
  },
];

export const VALID_STAMP_IDS: StampId[] = STAMP_TEMPLATES.map((t) => t.id);

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws a crisp, stylized storyboard stamp directly onto a Canvas 2D context
 * centered at (x, y) using normalized -50..50 coordinates scaled by `scale * 1.4`.
 */
export function drawStampOnCanvas(
  ctx: CanvasRenderingContext2D,
  stamp: Pick<
    PlacedStamp,
    "stampId" | "x" | "y" | "scale" | "flipX" | "rotation" | "color"
  >
): void {
  const { stampId, x, y, scale, flipX, rotation = 0, color } = stamp;
  const s = Math.max(0.35, Math.min(3.2, scale)) * 1.4;
  const ink = color || "#18181B";

  ctx.save();
  ctx.translate(x, y);
  if (rotation) {
    ctx.rotate((rotation * Math.PI) / 180);
  }
  ctx.scale(flipX ? -s : s, s);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (stampId) {
    case "capybara": {
      // Ground shadow
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.beginPath();
      ctx.ellipse(0, 32, 30, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ears
      ctx.fillStyle = "#9E6B42";
      ctx.strokeStyle = "#3B2415";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(-20, -16, 6, 7, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(20, -16, 6, 7, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Chubby body
      ctx.fillStyle = "#C18C60";
      ctx.beginPath();
      ctx.ellipse(0, 14, 28, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Belly patch
      ctx.fillStyle = "#DFBB97";
      ctx.beginPath();
      ctx.ellipse(0, 17, 17, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Paws
      ctx.fillStyle = "#7D5131";
      ctx.beginPath();
      ctx.ellipse(-12, 28, 6.5, 4, 0, 0, Math.PI * 2);
      ctx.ellipse(12, 28, 6.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Head
      ctx.fillStyle = "#CE9B6E";
      drawRoundedRectPath(ctx, -24, -20, 48, 34, 16);
      ctx.fill();
      ctx.stroke();

      // Muzzle & cheeks
      ctx.fillStyle = "rgba(158, 107, 66, 0.5)";
      ctx.beginPath();
      ctx.ellipse(0, 2, 12, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(246, 165, 165, 0.65)";
      ctx.beginPath();
      ctx.ellipse(-16, 1, 4.2, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(16, 1, 4.2, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Chill eyes
      ctx.fillStyle = "#2C1B11";
      ctx.beginPath();
      ctx.ellipse(-11, -5, 2.8, 2.2, 0, 0, Math.PI * 2);
      ctx.ellipse(11, -5, 2.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Nose & Y-mouth
      ctx.fillStyle = "#4A2E1A";
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.5, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#4A2E1A";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 2.8);
      ctx.lineTo(0, 5.5);
      ctx.moveTo(-4, 6);
      ctx.quadraticCurveTo(-2, 7.5, 0, 5.5);
      ctx.quadraticCurveTo(2, 7.5, 4, 6);
      ctx.stroke();

      // Signature yuzu orange on head
      ctx.fillStyle = "#F59E0B";
      ctx.strokeStyle = "#3B2415";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -27, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Leaf
      ctx.fillStyle = "#34D399";
      ctx.beginPath();
      ctx.moveTo(1, -35);
      ctx.quadraticCurveTo(7, -39, 10, -34);
      ctx.quadraticCurveTo(5, -31, 1, -35);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case "cat": {
      // Ground shadow
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.beginPath();
      ctx.ellipse(0, 32, 25, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Curled tail
      ctx.strokeStyle = "#DDA16E";
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(20, 22);
      ctx.bezierCurveTo(32, 20, 36, 10, 31, 3);
      ctx.stroke();

      // Loaf body
      ctx.fillStyle = "#FFF7EE";
      ctx.strokeStyle = "#3B271D";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 16, 23, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pointy ears
      ctx.fillStyle = "#E5A872";
      ctx.beginPath();
      ctx.moveTo(-21, -8);
      ctx.lineTo(-24, -29);
      ctx.lineTo(-7, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(21, -8);
      ctx.lineTo(24, -29);
      ctx.lineTo(7, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Head
      ctx.fillStyle = "#FFFBF5";
      ctx.beginPath();
      ctx.ellipse(0, -4, 23, 18.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Forehead stripes
      ctx.strokeStyle = "#DDA16E";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4, -21);
      ctx.lineTo(-4, -16);
      ctx.moveTo(0, -22);
      ctx.lineTo(0, -15.5);
      ctx.moveTo(4, -21);
      ctx.lineTo(4, -16);
      ctx.stroke();

      // Eyes
      ctx.fillStyle = "#3B271D";
      ctx.beginPath();
      ctx.arc(-9.5, -4, 3, 0, Math.PI * 2);
      ctx.arc(9.5, -4, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(-10.5, -5, 1, 0, Math.PI * 2);
      ctx.arc(8.5, -5, 1, 0, Math.PI * 2);
      ctx.fill();

      // Cheeks & pink nose
      ctx.fillStyle = "rgba(249, 168, 212, 0.58)";
      ctx.beginPath();
      ctx.ellipse(-15.5, 1, 3.8, 2.2, 0, 0, Math.PI * 2);
      ctx.ellipse(15.5, 1, 3.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#F472B6";
      ctx.beginPath();
      ctx.moveTo(-2.5, 0);
      ctx.lineTo(2.5, 0);
      ctx.lineTo(0, 2.6);
      ctx.closePath();
      ctx.fill();

      // Mouth & whiskers
      ctx.strokeStyle = "#3B271D";
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-4.5, 4);
      ctx.quadraticCurveTo(-2, 6.5, 0, 3.5);
      ctx.quadraticCurveTo(2, 6.5, 4.5, 4);
      ctx.stroke();

      ctx.strokeStyle = "#9A7D65";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-26, -1);
      ctx.lineTo(-19, 0);
      ctx.moveTo(-26, 3);
      ctx.lineTo(-19, 2.5);
      ctx.moveTo(26, -1);
      ctx.lineTo(19, 0);
      ctx.moveTo(26, 3);
      ctx.lineTo(19, 2.5);
      ctx.stroke();

      // Tucked paws
      ctx.fillStyle = "#FFFDF9";
      ctx.strokeStyle = "#3B271D";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-9, 29, 5.5, 3.5, 0, 0, Math.PI * 2);
      ctx.ellipse(9, 29, 5.5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case "cat-walk": {
      ctx.strokeStyle = "#3B271D";
      ctx.lineWidth = 3.2;
      // Tail
      ctx.beginPath();
      ctx.moveTo(-22, 2);
      ctx.bezierCurveTo(-36, -6, -38, -22, -26, -24);
      ctx.stroke();
      // Legs
      ctx.beginPath();
      ctx.moveTo(-14, 14);
      ctx.lineTo(-18, 33);
      ctx.moveTo(-4, 15);
      ctx.lineTo(-1, 33);
      ctx.moveTo(10, 14);
      ctx.lineTo(7, 33);
      ctx.moveTo(17, 13);
      ctx.lineTo(23, 32);
      ctx.stroke();
      // Body
      ctx.fillStyle = "#FFF7EE";
      ctx.beginPath();
      ctx.ellipse(0, 6, 24, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Ears
      ctx.fillStyle = "#E5A872";
      ctx.beginPath();
      ctx.moveTo(16, -14);
      ctx.lineTo(15, -26);
      ctx.lineTo(24, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(27, -14);
      ctx.lineTo(31, -26);
      ctx.lineTo(23, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Head
      ctx.fillStyle = "#FFFBF5";
      ctx.beginPath();
      ctx.arc(23, -7, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#3B271D";
      ctx.beginPath();
      ctx.arc(27, -8, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#F472B6";
      ctx.beginPath();
      ctx.arc(34, -5, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "person-stand": {
      ctx.strokeStyle = ink;
      ctx.fillStyle = "rgba(228,228,231,0.85)";
      ctx.lineWidth = 3;
      // Head
      ctx.beginPath();
      ctx.arc(0, -31, 10.5, 0, Math.PI * 2);
      ctx.fillStyle = "#FAFAF8";
      ctx.fill();
      ctx.stroke();
      // Torso
      ctx.fillStyle = "rgba(212,212,216,0.85)";
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.quadraticCurveTo(0, -18, 14, -10);
      ctx.lineTo(11, 14);
      ctx.lineTo(-11, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Arms & legs
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.lineTo(-22, 13);
      ctx.moveTo(14, -8);
      ctx.lineTo(22, 13);
      ctx.moveTo(-6, 14);
      ctx.lineTo(-9, 41);
      ctx.moveTo(6, 14);
      ctx.lineTo(9, 41);
      ctx.stroke();
      break;
    }

    case "person-walk": {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.2;
      ctx.fillStyle = "#FAFAF8";
      ctx.beginPath();
      ctx.arc(3, -32, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(212,212,216,0.85)";
      ctx.beginPath();
      ctx.moveTo(-6, -18);
      ctx.lineTo(10, -16);
      ctx.lineTo(6, 12);
      ctx.lineTo(-8, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-4, -13);
      ctx.lineTo(-20, 4);
      ctx.moveTo(8, -12);
      ctx.lineTo(21, 2);
      ctx.moveTo(-3, 11);
      ctx.lineTo(-18, 39);
      ctx.moveTo(4, 11);
      ctx.lineTo(18, 38);
      ctx.stroke();
      break;
    }

    case "person-sit": {
      ctx.strokeStyle = "#71717A";
      ctx.lineWidth = 2.8;
      // Stool / chair
      ctx.beginPath();
      ctx.moveTo(-22, 16);
      ctx.lineTo(6, 16);
      ctx.moveTo(-18, 16);
      ctx.lineTo(-18, 39);
      ctx.moveTo(2, 16);
      ctx.lineTo(2, 39);
      ctx.stroke();

      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.2;
      ctx.fillStyle = "#FAFAF8";
      ctx.beginPath();
      ctx.arc(-8, -28, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(212,212,216,0.85)";
      ctx.beginPath();
      ctx.moveTo(-16, -15);
      ctx.lineTo(-1, -15);
      ctx.lineTo(1, 13);
      ctx.lineTo(-15, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-1, -8);
      ctx.lineTo(14, 1);
      ctx.moveTo(0, 11);
      ctx.lineTo(20, 13);
      ctx.lineTo(23, 38);
      ctx.stroke();
      break;
    }

    case "portrait": {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      // Shoulders
      ctx.fillStyle = "rgba(212,212,216,0.85)";
      ctx.beginPath();
      ctx.moveTo(-34, 42);
      ctx.quadraticCurveTo(-30, 14, 0, 14);
      ctx.quadraticCurveTo(30, 14, 34, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Face oval
      ctx.fillStyle = "#FAFAF8";
      ctx.beginPath();
      ctx.ellipse(0, -10, 19, 23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Eyes & expression
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(-7, -12, 2.2, 0, Math.PI * 2);
      ctx.arc(7, -12, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-5, -1);
      ctx.quadraticCurveTo(0, 3, 5, -1);
      ctx.stroke();
      break;
    }

    case "two-people": {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      // Foreground OTS shoulder + back of head (left)
      ctx.fillStyle = "rgba(161,161,170,0.85)";
      ctx.beginPath();
      ctx.moveTo(-42, 42);
      ctx.quadraticCurveTo(-38, 12, -12, 16);
      ctx.lineTo(-8, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-26, -6, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Background speaker facing left (right)
      ctx.fillStyle = "rgba(228,228,231,0.9)";
      ctx.beginPath();
      ctx.moveTo(6, 40);
      ctx.quadraticCurveTo(10, 6, 22, 6);
      ctx.quadraticCurveTo(36, 6, 39, 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FAFAF8";
      ctx.beginPath();
      ctx.arc(22, -12, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(17, -13, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "camera": {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.8;
      // Tripod legs
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(-20, 38);
      ctx.moveTo(-6, 12);
      ctx.lineTo(8, 38);
      ctx.moveTo(-6, 12);
      ctx.lineTo(-6, 38);
      ctx.stroke();
      // Camera body
      ctx.fillStyle = "#27272A";
      drawRoundedRectPath(ctx, -28, -14, 42, 26, 6);
      ctx.fill();
      ctx.stroke();
      // Matte box / lens
      ctx.fillStyle = "#52525B";
      ctx.beginPath();
      ctx.moveTo(14, -7);
      ctx.lineTo(31, -15);
      ctx.lineTo(31, 13);
      ctx.lineTo(14, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Top handle / reel
      ctx.beginPath();
      ctx.arc(-14, -22, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case "sun-light": {
      ctx.strokeStyle = "#D97706";
      ctx.fillStyle = "#FDE68A";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 21, Math.sin(a) * 21);
        ctx.lineTo(Math.cos(a) * 31, Math.sin(a) * 31);
        ctx.stroke();
      }
      break;
    }

    case "tree": {
      ctx.strokeStyle = "#78350F";
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, 38);
      ctx.moveTo(0, 18);
      ctx.lineTo(-11, 9);
      ctx.moveTo(0, 14);
      ctx.lineTo(11, 6);
      ctx.stroke();

      ctx.fillStyle = "#BBF7D0";
      ctx.strokeStyle = "#166534";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(-15, -4, 14, 0, Math.PI * 2);
      ctx.arc(15, -4, 14, 0, Math.PI * 2);
      ctx.arc(0, -16, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case "table-coffee": {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-26, 6);
      ctx.lineTo(-26, 36);
      ctx.moveTo(26, 6);
      ctx.lineTo(26, 36);
      ctx.stroke();

      ctx.fillStyle = "#D6C7B2";
      drawRoundedRectPath(ctx, -36, -2, 72, 9, 3);
      ctx.fill();
      ctx.stroke();

      // Coffee mug
      ctx.fillStyle = "#FAFAF8";
      drawRoundedRectPath(ctx, -10, -16, 16, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6, -9, 4.5, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      break;
    }

    case "car": {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.fillStyle = "#E4E4E7";
      ctx.beginPath();
      ctx.moveTo(-36, 14);
      ctx.lineTo(-30, -4);
      ctx.lineTo(-10, -14);
      ctx.lineTo(18, -14);
      ctx.lineTo(31, -2);
      ctx.lineTo(40, 2);
      ctx.lineTo(40, 18);
      ctx.lineTo(-36, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Windows
      ctx.fillStyle = "#DBEAFE";
      ctx.beginPath();
      ctx.moveTo(-24, -3);
      ctx.lineTo(-9, -10);
      ctx.lineTo(15, -10);
      ctx.lineTo(25, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Wheels
      ctx.fillStyle = "#27272A";
      ctx.beginPath();
      ctx.arc(-20, 20, 9, 0, Math.PI * 2);
      ctx.arc(22, 20, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case "window": {
      ctx.fillStyle = "rgba(219, 234, 254, 0.55)";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.2;
      drawRoundedRectPath(ctx, -32, -34, 64, 68, 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(0, 34);
      ctx.moveTo(-32, 0);
      ctx.lineTo(32, 0);
      ctx.stroke();
      break;
    }

    // --- OVERHEAD FLOOR PLAN TEMPLATES ---
    case "fp-camera": {
      // Field-of-view cone pointing up (-Y)
      ctx.fillStyle = "rgba(37, 99, 235, 0.14)";
      ctx.strokeStyle = "rgba(37, 99, 235, 0.55)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(-34, -44);
      ctx.lineTo(34, -44);
      ctx.lineTo(8, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Matte box / lens
      ctx.fillStyle = "#3F3F46";
      ctx.strokeStyle = "#18181B";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.lineTo(-13, -16);
      ctx.lineTo(13, -16);
      ctx.lineTo(9, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Top-down camera body
      ctx.fillStyle = "#18181B";
      drawRoundedRectPath(ctx, -14, -6, 28, 28, 5);
      ctx.fill();
      ctx.stroke();

      // Label "CAM"
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 8px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("CAM", 0, 8);
      break;
    }

    case "fp-actor": {
      // Top-down shoulders oval
      ctx.fillStyle = "#E4E4E7";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 4, 24, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Nose / facing indicator pointing up (-Y)
      ctx.fillStyle = "#2563EB";
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(-5, -12);
      ctx.lineTo(5, -12);
      ctx.closePath();
      ctx.fill();

      // Head circle
      ctx.fillStyle = "#FAFAF8";
      ctx.beginPath();
      ctx.arc(0, -2, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case "fp-keylight": {
      // Warm softbox light cone pointing up (-Y)
      ctx.fillStyle = "rgba(245, 158, 11, 0.2)";
      ctx.strokeStyle = "rgba(217, 119, 6, 0.5)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-20, -4);
      ctx.lineTo(-36, -42);
      ctx.lineTo(36, -42);
      ctx.lineTo(20, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Softbox housing
      ctx.fillStyle = "#FDE68A";
      ctx.strokeStyle = "#B45309";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-22, -4);
      ctx.lineTo(22, -4);
      ctx.lineTo(10, 14);
      ctx.lineTo(-10, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Stand dot
      ctx.fillStyle = "#78350F";
      ctx.beginPath();
      ctx.arc(0, 20, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "fp-rimlight": {
      // Cool accent / rim beam pointing up (-Y)
      ctx.fillStyle = "rgba(56, 189, 248, 0.2)";
      ctx.strokeStyle = "rgba(2, 132, 199, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(-24, -42);
      ctx.lineTo(24, -42);
      ctx.lineTo(10, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Fresnel lamp head + barn doors
      ctx.fillStyle = "#E0F2FE";
      ctx.strokeStyle = "#0369A1";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 4, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-11, -5);
      ctx.lineTo(-17, -14);
      ctx.moveTo(11, -5);
      ctx.lineTo(17, -14);
      ctx.stroke();
      break;
    }

    case "fp-axis": {
      // 180-degree rule dashed red line
      ctx.strokeStyle = "#DC2626";
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(-42, 0);
      ctx.lineTo(42, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoints
      ctx.fillStyle = "#DC2626";
      ctx.beginPath();
      ctx.arc(-42, 0, 3.5, 0, Math.PI * 2);
      ctx.arc(42, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Badge label
      ctx.fillStyle = "#FEF2F2";
      ctx.strokeStyle = "#DC2626";
      ctx.lineWidth = 1.5;
      drawRoundedRectPath(ctx, -18, -10, 36, 18, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#DC2626";
      ctx.font = "700 9px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("180°", 0, -0.5);
      break;
    }

    case "fp-window": {
      // Architectural wall + glass pane
      ctx.fillStyle = "#3F3F46";
      drawRoundedRectPath(ctx, -40, -5, 12, 10, 2);
      ctx.fill();
      drawRoundedRectPath(ctx, 28, -5, 12, 10, 2);
      ctx.fill();

      ctx.fillStyle = "#BAE6FD";
      ctx.strokeStyle = "#0284C7";
      ctx.lineWidth = 2.2;
      drawRoundedRectPath(ctx, -28, -4, 56, 8, 2);
      ctx.fill();
      ctx.stroke();

      // Daylight entry arrows pointing down (+Y)
      ctx.strokeStyle = "#0284C7";
      ctx.lineWidth = 2;
      for (const ax of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.moveTo(ax, 8);
        ctx.lineTo(ax, 24);
        ctx.lineTo(ax - 3.5, 19);
        ctx.moveTo(ax, 24);
        ctx.lineTo(ax + 3.5, 19);
        ctx.stroke();
      }
      break;
    }

    case "fp-dolly": {
      // Parallel rails
      ctx.strokeStyle = "#52525B";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-40, -10);
      ctx.lineTo(40, -10);
      ctx.moveTo(-40, 10);
      ctx.lineTo(40, 10);
      ctx.stroke();

      // Cross sleepers
      ctx.lineWidth = 2;
      for (let rx = -34; rx <= 34; rx += 13.6) {
        ctx.beginPath();
        ctx.moveTo(rx, -12);
        ctx.lineTo(rx, 12);
        ctx.stroke();
      }
      break;
    }
  }

  ctx.restore();
}

export type ShareMode = "edit" | "view" | "private";

export type TimeOfDay = "Day" | "Golden Hour" | "Night" | "Indoor";

export type ShotSize =
  | "Wide"
  | "Medium"
  | "Close-Up"
  | "Detail"
  | "POV"
  | "Over-Shoulder";

export type CameraMovement =
  | "Static"
  | "Tripod"
  | "Pan / Tilt"
  | "Handheld + Gyroflow"
  | "Gimbal Push"
  | "Tracking";

export type PrepCategory = "gear" | "schedule" | "crew" | "location";

export type BudgetCategory = "gear" | "location" | "props" | "food" | "other";

export interface TakeLog {
  id: string;
  takeNumber: number;
  isCircleTake: boolean;
  rollClip: string;
  notes: string;
  timestamp: string;
}

export interface ColorSwatch {
  id: string;
  name: string;
  hex: string;
}

export interface BudgetItem {
  id: string;
  category: BudgetCategory;
  title: string;
  estimated: number;
  actual: number;
  isPaid: boolean;
  notes: string;
}

export interface ShotComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface SceneReferenceLink {
  id: string;
  label: string;
  url: string;
}

export type RosterDepartment =
  | "Production"
  | "Camera"
  | "Lighting"
  | "Sound"
  | "Cast"
  | "Art";

export interface RosterMember {
  id: string;
  name: string;
  role: string;
  department: RosterDepartment;
  callTime: string;
  phone: string;
  email?: string;
}

export interface CallSheetInfo {
  generalCallTime: string;
  shootAddress: string;
  parkingNotes: string;
  nearestHospital: string;
  weatherForecast: string;
  safetyNotes: string;
  roster: RosterMember[];
}

export interface Scene {
  id: string;
  orderIndex: number;
  title: string;
  location: string;
  timeOfDay: TimeOfDay;
  scriptText: string;
  notes: string;
  shootDay?: number;
  continuityNotes?: string;
  lookPreset?: string;
  lookColors?: string[];
  referenceLinks?: SceneReferenceLink[];
}

export interface Shot {
  id: string;
  sceneId: string;
  orderIndex: number;
  shotNumber: string;
  description: string;
  shotSize: ShotSize;
  movement: CameraMovement;
  lens: string;
  cameraSettings: string;
  durationSec: number;
  storyboardUrl: string | null;
  isFilmed: boolean;
  takes?: TakeLog[];
  comments?: ShotComment[];
}

export interface ReferenceItem {
  id: string;
  sceneId: string | null;
  imageUrl: string;
  sourceUrl: string;
  caption: string;
  vibeTag: string;
  createdAt: string;
}

export interface PrepItem {
  id: string;
  category: PrepCategory;
  title: string;
  detail: string;
  timeSlot: string;
  isDone: boolean;
  assignee?: string;
}

export type FolderColor =
  | "blue"
  | "indigo"
  | "emerald"
  | "amber"
  | "rose"
  | "slate";

export interface ProjectFolder {
  id: string;
  name: string;
  description: string;
  color: FolderColor;
  shareCode: string;
  shareMode: ShareMode;
  projectShareCodes: string[];
  ownerName?: string;
  origin?: "owned" | "shared";
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  title: string;
  logline: string;
  fullScript: string;
  shareCode: string;
  shareMode: ShareMode;
  passcode?: string;
  shootDate: string;
  cameraProfile: string;
  targetLut: string;
  scenes: Scene[];
  shots: Shot[];
  references: ReferenceItem[];
  prepItems: PrepItem[];
  callSheet?: CallSheetInfo;
  colorPalette?: ColorSwatch[];
  budgetCap?: number;
  budgetItems?: BudgetItem[];
  origin?: "owned" | "shared";
  createdAt: string;
  updatedAt: string;
}

export type WorkspaceTab = "script" | "shots" | "moodboard" | "prep" | "onset";

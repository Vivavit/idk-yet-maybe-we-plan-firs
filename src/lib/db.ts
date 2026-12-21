import { Project } from "./types";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";

const DB_NAME = "idk-plan-first-db";
const DB_VERSION = 1;
const STORE_NAME = "projects";
const CHANNEL_NAME = "idk-plan-first-sync";
const PENDING_SYNC_KEY = "plan-first-pending-cloud-sync";

// Unique ID per browser tab so we never treat another device's edit as our own echo
const TAB_CLIENT_ID =
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().slice(0, 12)
    : Math.random().toString(36).slice(2, 12);

// Exact revision keys (`SHARECODE::updatedAt`) saved by this tab
const ownSavedRevisions = new Set<string>();

function revisionKey(shareCode: string, updatedAt: string): string {
  return `${shareCode.toUpperCase()}::${updatedAt}`;
}

function recordOwnRevision(shareCode: string, updatedAt: string) {
  const key = revisionKey(shareCode, updatedAt);
  ownSavedRevisions.add(key);
  if (ownSavedRevisions.size > 80) {
    const first = ownSavedRevisions.values().next().value;
    if (first) ownSavedRevisions.delete(first);
  }
}

function isOwnRevision(shareCode: string, updatedAt?: string): boolean {
  if (!updatedAt) return false;
  return ownSavedRevisions.has(revisionKey(shareCode, updatedAt));
}

// Track shareCodes that failed cloud upload (e.g., while offline) for auto-retry
function getPendingSyncSet(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(PENDING_SYNC_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function savePendingSyncSet(set: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      PENDING_SYNC_KEY,
      JSON.stringify(Array.from(set))
    );
  } catch {
    // ignore storage errors
  }
}

function markPendingCloudSync(shareCode: string) {
  const set = getPendingSyncSet();
  set.add(shareCode.toUpperCase());
  savePendingSyncSet(set);
}

function clearPendingCloudSync(shareCode: string) {
  const set = getPendingSyncSet();
  if (set.delete(shareCode.toUpperCase())) {
    savePendingSyncSet(set);
  }
}

export function hasPendingCloudSync(shareCode: string): boolean {
  return getPendingSyncSet().has(shareCode.toUpperCase());
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("shareCode", "shareCode", { unique: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function getSyncChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) {
    return null;
  }
  return new BroadcastChannel(CHANNEL_NAME);
}

export function broadcastProjectChange(
  projectId: string,
  shareCode: string,
  updatedAt?: string
) {
  const ch = getSyncChannel();
  if (!ch) return;
  ch.postMessage({
    type: "PROJECT_UPDATED",
    projectId,
    shareCode: shareCode.toUpperCase(),
    updatedAt,
    senderId: TAB_CLIENT_ID,
    ts: Date.now(),
  });
  ch.close();
}

// Keep active Supabase broadcast channels per shareCode so saves can ping peers instantly
const activeSyncChannels = new Map<
  string,
  ReturnType<NonNullable<ReturnType<typeof getSupabaseClient>>["channel"]>
>();

async function notifyCloudPeers(shareCode: string, updatedAt: string) {
  const code = shareCode.toUpperCase();
  const existing = activeSyncChannels.get(code);
  if (existing) {
    try {
      await existing.send({
        type: "broadcast",
        event: "project_sync",
        payload: {
          shareCode: code,
          updatedAt,
          senderId: TAB_CLIENT_ID,
        },
      });
    } catch {
      // ignore transient broadcast error
    }
  }
}

export interface SaveProjectResult {
  project: Project;
  cloudSynced: boolean;
  cloudError?: string;
}

export function normalizeProject(raw: Project): Project {
  return {
    ...raw,
    shareCode: (raw.shareCode || "").toUpperCase(),
    fullScript: raw.fullScript ?? "",
    passcode: raw.passcode ?? "",
    scenes: Array.isArray(raw.scenes) ? raw.scenes : [],
    shots: Array.isArray(raw.shots)
      ? raw.shots.map((sh) => ({
          ...sh,
          takes: Array.isArray(sh.takes) ? sh.takes : [],
        }))
      : [],
    references: Array.isArray(raw.references) ? raw.references : [],
    prepItems: Array.isArray(raw.prepItems) ? raw.prepItems : [],
    colorPalette: Array.isArray(raw.colorPalette) ? raw.colorPalette : [],
    budgetCap: typeof raw.budgetCap === "number" ? raw.budgetCap : 0,
    budgetItems: Array.isArray(raw.budgetItems) ? raw.budgetItems : [],
  };
}

async function saveProjectLocalOnly(project: Project): Promise<Project> {
  const normalized = normalizeProject(project);
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(normalized);
    req.onsuccess = () => resolve(normalized);
    req.onerror = () => reject(req.error);
  });
}

async function getProjectLocalByShareCode(
  shareCode: string
): Promise<Project | null> {
  const code = shareCode.toUpperCase();
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const idx = store.index("shareCode");
    const req = idx.get(code);
    req.onsuccess = () => {
      const res = req.result as Project | undefined;
      resolve(res ? normalizeProject(res) : null);
    };
    req.onerror = () => reject(req.error);
  });
}

async function fetchProjectRemote(shareCode: string): Promise<Project | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const code = shareCode.toUpperCase();
  const { data, error } = await sb
    .from("projects")
    .select("data")
    .eq("share_code", code)
    .maybeSingle();

  if (error || !data?.data) return null;
  return normalizeProject(data.data as Project);
}

async function pushProjectToCloud(
  project: Project
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb) {
    return { ok: false, error: "Supabase is not configured" };
  }

  const serializedSize = new TextEncoder().encode(JSON.stringify(project)).length;
  if (serializedSize >= 740000) {
    return {
      ok: false,
      error:
        "Project size exceeded the 750KB cloud limit. Clear a few large storyboard frames or export JSON.",
    };
  }

  try {
    const { error } = await sb.from("projects").upsert(
      {
        id: project.id,
        share_code: project.shareCode.toUpperCase(),
        share_mode: project.shareMode,
        passcode: project.passcode || "",
        data: project,
        updated_at: project.updatedAt,
      },
      { onConflict: "id" }
    );

    if (error) {
      return {
        ok: false,
        error:
          error.message ||
          "Cloud sync rejected. Check Supabase RLS policies or share mode.",
      };
    }

    clearPendingCloudSync(project.shareCode);
    await notifyCloudPeers(project.shareCode, project.updatedAt);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Network error during cloud sync",
    };
  }
}

export function subscribeProjectChanges(
  onMessage: (payload: {
    type: string;
    projectId?: string;
    shareCode?: string;
    project?: Project;
  }) => void,
  shareCodeFilter?: string
): () => void {
  const cleanups: (() => void)[] = [];

  // 1. Local multi-tab BroadcastChannel
  const ch = getSyncChannel();
  if (ch) {
    const handler = (event: MessageEvent) => {
      if (!event.data) return;
      if (event.data.senderId === TAB_CLIENT_ID) return;
      onMessage(event.data);
    };
    ch.addEventListener("message", handler);
    cleanups.push(() => {
      ch.removeEventListener("message", handler);
      ch.close();
    });
  }

  // 2. Supabase Realtime: BOTH postgres_changes (INSERT + UPDATE) AND Broadcast sync ping
  const sb = getSupabaseClient();
  if (sb && shareCodeFilter) {
    const code = shareCodeFilter.toUpperCase();
    const channel = sb
      .channel(`project-sync-${code}`, {
        config: { broadcast: { self: false } },
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "projects",
          filter: `share_code=eq.${code}`,
        },
        (payload) => {
          const row = payload.new as { data?: Project } | undefined;
          if (!row?.data) return;
          const incoming = normalizeProject(row.data);
          if (isOwnRevision(incoming.shareCode, incoming.updatedAt)) return;
          saveProjectLocalOnly(incoming).catch(() => {});
          onMessage({
            type: "PROJECT_UPDATED",
            projectId: incoming.id,
            shareCode: incoming.shareCode,
            project: incoming,
          });
        }
      )
      .on("broadcast", { event: "project_sync" }, async ({ payload }) => {
        if (!payload || payload.senderId === TAB_CLIENT_ID) return;
        if (isOwnRevision(code, payload.updatedAt)) return;
        try {
          const remote = await fetchProjectRemote(code);
          if (!remote) return;
          if (isOwnRevision(remote.shareCode, remote.updatedAt)) return;
          await saveProjectLocalOnly(remote).catch(() => {});
          onMessage({
            type: "PROJECT_UPDATED",
            projectId: remote.id,
            shareCode: remote.shareCode,
            project: remote,
          });
        } catch {
          // ignore transient fetch errors
        }
      })
      .subscribe();

    activeSyncChannels.set(code, channel);

    cleanups.push(() => {
      if (activeSyncChannels.get(code) === channel) {
        activeSyncChannels.delete(code);
      }
      sb.removeChannel(channel);
    });
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}

export async function listProjects(): Promise<Project[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = ((req.result as Project[]) || []).map(normalizeProject);
      items.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

/**
 * Loads a shoot by share code with timestamp-aware conflict resolution:
 * - If local has queued offline edits newer than remote, pushes local up first.
 * - Otherwise prefers the newer version between Supabase and IndexedDB.
 */
export async function getProjectByShareCode(
  shareCode: string
): Promise<Project | null> {
  const code = shareCode.toUpperCase();
  const local = await getProjectLocalByShareCode(code).catch(() => null);

  if (isSupabaseConfigured) {
    try {
      const remote = await fetchProjectRemote(code);

      if (local && hasPendingCloudSync(code)) {
        const localMs = new Date(local.updatedAt).getTime() || 0;
        const remoteMs = remote ? new Date(remote.updatedAt).getTime() || 0 : 0;
        if (!remote || localMs >= remoteMs) {
          await pushProjectToCloud(local);
          return local;
        }
      }

      if (remote && local) {
        const localMs = new Date(local.updatedAt).getTime() || 0;
        const remoteMs = new Date(remote.updatedAt).getTime() || 0;
        if (remoteMs >= localMs) {
          await saveProjectLocalOnly(remote).catch(() => {});
          return remote;
        }
        // Local is strictly newer than remote: push local to keep cloud fresh
        await pushProjectToCloud(local);
        return local;
      }

      if (remote) {
        await saveProjectLocalOnly(remote).catch(() => {});
        return remote;
      }

      if (local) {
        // Local exists but hasn't been uploaded to Supabase yet — push it now
        await pushProjectToCloud(local);
        return local;
      }
    } catch {
      // Offline — fall through to local IndexedDB
    }
  }

  return local;
}

export async function saveProject(project: Project): Promise<Project> {
  const res = await saveProjectWithStatus(project);
  return res.project;
}

export async function saveProjectWithStatus(
  project: Project
): Promise<SaveProjectResult> {
  const updated: Project = normalizeProject({
    ...project,
    updatedAt: new Date().toISOString(),
  });

  recordOwnRevision(updated.shareCode, updated.updatedAt);
  await saveProjectLocalOnly(updated);
  broadcastProjectChange(updated.id, updated.shareCode, updated.updatedAt);

  if (!isSupabaseConfigured) {
    return { project: updated, cloudSynced: false };
  }

  const push = await pushProjectToCloud(updated);
  if (!push.ok) {
    markPendingCloudSync(updated.shareCode);
    return {
      project: updated,
      cloudSynced: false,
      cloudError: push.error,
    };
  }

  return { project: updated, cloudSynced: true };
}

/**
 * Retries any locally queued cloud saves when the browser comes back online
 * or the user taps Retry Sync.
 */
export async function flushPendingCloudSyncs(): Promise<{
  syncedCount: number;
  failedCount: number;
}> {
  if (!isSupabaseConfigured) return { syncedCount: 0, failedCount: 0 };
  const pending = Array.from(getPendingSyncSet());
  let syncedCount = 0;
  let failedCount = 0;

  for (const code of pending) {
    const local = await getProjectLocalByShareCode(code).catch(() => null);
    if (!local) {
      clearPendingCloudSync(code);
      continue;
    }
    const push = await pushProjectToCloud(local);
    if (push.ok) {
      syncedCount++;
    } else {
      failedCount++;
    }
  }

  return { syncedCount, failedCount };
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => {
      broadcastProjectChange(id, "");
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
}

export function generateId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Generates a 12-character unguessable share code (~32^12 combinations)
 * safe for unlisted Google-Docs-style sharing.
 */
export function generateShareCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 12; i++) {
      code += chars[bytes[i] % chars.length];
    }
    return code;
  }
  for (let i = 0; i < 12; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function exportProjectJson(project: Project) {
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${
    project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "shoot-plan"
  }.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function parseImportedProject(file: File): Promise<Project> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<Project>;
  if (
    !parsed ||
    typeof parsed.title !== "string" ||
    !Array.isArray(parsed.scenes)
  ) {
    throw new Error("Invalid project JSON file.");
  }
  const now = new Date().toISOString();
  return normalizeProject({
    id: generateId("proj"),
    title: parsed.title,
    logline: parsed.logline || "",
    fullScript: parsed.fullScript || "",
    shareCode: generateShareCode(),
    shareMode: parsed.shareMode || "edit",
    passcode: parsed.passcode || "",
    shootDate: parsed.shootDate || now.slice(0, 10),
    cameraProfile: parsed.cameraProfile || "4K 24p · 1/50",
    targetLut: parsed.targetLut || "Neutral Rec.709",
    scenes: parsed.scenes || [],
    shots: parsed.shots || [],
    references: parsed.references || [],
    prepItems: parsed.prepItems || [],
    colorPalette: parsed.colorPalette || [],
    budgetCap: parsed.budgetCap || 0,
    budgetItems: parsed.budgetItems || [],
    createdAt: now,
    updatedAt: now,
  });
}

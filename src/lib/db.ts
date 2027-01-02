import { FolderColor, Project, ProjectFolder } from "./types";
import { FriendProfile, saveFriendProfile } from "./profile";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";

const DB_NAME = "idk-plan-first-db";
const DB_VERSION = 2;
const STORE_NAME = "projects";
const FOLDERS_STORE = "folders";
const CHANNEL_NAME = "idk-plan-first-sync";
const PENDING_SYNC_KEY = "plan-first-pending-cloud-sync";
const PENDING_FOLDER_SYNC_KEY = "plan-first-pending-folder-sync";
const SHARED_PROJECTS_KEY = "plan-first-shared-project-codes";
const SHARED_FOLDERS_KEY = "plan-first-shared-folder-codes";

const VALID_FOLDER_COLORS: FolderColor[] = [
  "blue",
  "indigo",
  "emerald",
  "amber",
  "rose",
  "slate",
];

// Unique ID per browser tab so we never treat another device's edit as our own echo
const TAB_CLIENT_ID =
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().slice(0, 12)
    : Math.random().toString(36).slice(2, 12);

// Exact revision keys (`PREFIX::SHARECODE::updatedAt`) saved by this tab
const ownSavedRevisions = new Set<string>();

function revisionKey(prefix: string, shareCode: string, updatedAt: string): string {
  return `${prefix}::${shareCode.toUpperCase()}::${updatedAt}`;
}

function recordOwnRevision(prefix: string, shareCode: string, updatedAt: string) {
  const key = revisionKey(prefix, shareCode, updatedAt);
  ownSavedRevisions.add(key);
  if (ownSavedRevisions.size > 120) {
    const first = ownSavedRevisions.values().next().value;
    if (first) ownSavedRevisions.delete(first);
  }
}

function isOwnRevision(prefix: string, shareCode: string, updatedAt?: string): boolean {
  if (!updatedAt) return false;
  return ownSavedRevisions.has(revisionKey(prefix, shareCode, updatedAt));
}

// Generic localStorage string-set helpers
function readCodeSet(storageKey: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.map((v) => String(v).toUpperCase()))
      : new Set();
  } catch {
    return new Set();
  }
}

function writeCodeSet(storageKey: string, set: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage quota errors
  }
}

function addCode(storageKey: string, code: string) {
  if (!code) return;
  const set = readCodeSet(storageKey);
  set.add(code.toUpperCase());
  writeCodeSet(storageKey, set);
}

function removeCode(storageKey: string, code: string) {
  if (!code) return;
  const set = readCodeSet(storageKey);
  if (set.delete(code.toUpperCase())) {
    writeCodeSet(storageKey, set);
  }
}

export function isProjectShared(shareCode: string): boolean {
  return readCodeSet(SHARED_PROJECTS_KEY).has(shareCode.toUpperCase());
}

export function markProjectAsShared(shareCode: string): void {
  addCode(SHARED_PROJECTS_KEY, shareCode);
}

export function isFolderShared(shareCode: string): boolean {
  return readCodeSet(SHARED_FOLDERS_KEY).has(shareCode.toUpperCase());
}

export function markFolderAsShared(shareCode: string): void {
  addCode(SHARED_FOLDERS_KEY, shareCode);
}

export function hasPendingCloudSync(shareCode: string): boolean {
  return readCodeSet(PENDING_SYNC_KEY).has(shareCode.toUpperCase());
}

function hasPendingFolderCloudSync(shareCode: string): boolean {
  return readCodeSet(PENDING_FOLDER_SYNC_KEY).has(shareCode.toUpperCase());
}

/**
 * Ask the browser for persistent storage so mobile Safari / Chrome won't evict
 * locally saved shoots and folders when disk space runs low.
 */
let persistRequested = false;
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof window === "undefined" || persistRequested) return false;
  persistRequested = true;
  try {
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      const already = await navigator.storage.persisted?.();
      if (already) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // ignore unsupported environments
  }
  return false;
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
      if (!db.objectStoreNames.contains(FOLDERS_STORE)) {
        const fStore = db.createObjectStore(FOLDERS_STORE, { keyPath: "id" });
        fStore.createIndex("shareCode", "shareCode", { unique: true });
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

export function broadcastFolderChange(
  folderId: string,
  shareCode: string,
  updatedAt?: string
) {
  const ch = getSyncChannel();
  if (!ch) return;
  ch.postMessage({
    type: "FOLDER_UPDATED",
    folderId,
    shareCode: shareCode.toUpperCase(),
    updatedAt,
    senderId: TAB_CLIENT_ID,
    ts: Date.now(),
  });
  ch.close();
}

// Active Supabase broadcast channels so saves ping peers immediately
const activeSyncChannels = new Map<
  string,
  ReturnType<NonNullable<ReturnType<typeof getSupabaseClient>>["channel"]>
>();

const activeFolderSyncChannels = new Map<
  string,
  ReturnType<NonNullable<ReturnType<typeof getSupabaseClient>>["channel"]>
>();

async function notifyCloudPeers(shareCode: string, updatedAt: string) {
  const code = shareCode.toUpperCase();
  const existing = activeSyncChannels.get(code);
  if (existing && existing.state === "joined") {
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

async function notifyFolderCloudPeers(shareCode: string, updatedAt: string) {
  const code = shareCode.toUpperCase();
  const existing = activeFolderSyncChannels.get(code);
  if (existing && existing.state === "joined") {
    try {
      await existing.send({
        type: "broadcast",
        event: "folder_sync",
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

export interface SaveFolderResult {
  folder: ProjectFolder;
  cloudSynced: boolean;
  cloudError?: string;
}

export function normalizeProject(raw: Project): Project {
  const code = (raw.shareCode || "").toUpperCase();
  return {
    ...raw,
    shareCode: code,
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
    origin: isProjectShared(code) ? "shared" : "owned",
  };
}

export function normalizeFolder(raw: ProjectFolder): ProjectFolder {
  const code = (raw.shareCode || "").toUpperCase();
  const color = VALID_FOLDER_COLORS.includes(raw.color) ? raw.color : "blue";
  const uniqueCodes = Array.from(
    new Set(
      (Array.isArray(raw.projectShareCodes) ? raw.projectShareCodes : [])
        .map((c) => String(c).trim().toUpperCase())
        .filter(Boolean)
    )
  ).slice(0, 200);

  return {
    ...raw,
    name: (raw.name || "Untitled Folder").trim().slice(0, 80),
    description: (raw.description || "").trim().slice(0, 240),
    color,
    shareCode: code,
    shareMode:
      raw.shareMode === "view" || raw.shareMode === "private"
        ? raw.shareMode
        : "edit",
    projectShareCodes: uniqueCodes,
    ownerName: raw.ownerName ? String(raw.ownerName).slice(0, 40) : undefined,
    origin: isFolderShared(code) ? "shared" : "owned",
  };
}

// ============================================================
// PROJECTS: Local IndexedDB + Supabase Cloud Sync
// ============================================================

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
  const normalized = normalizeProject(data.data as Project);
  if (normalized.shareMode === "private") return null;
  return normalized;
}

async function fetchProjectsRemoteBatch(
  shareCodes: string[]
): Promise<Project[]> {
  const sb = getSupabaseClient();
  if (!sb || shareCodes.length === 0) return [];
  const cleanCodes = Array.from(
    new Set(shareCodes.map((c) => c.toUpperCase()).filter(Boolean))
  ).slice(0, 100);
  if (cleanCodes.length === 0) return [];

  const { data, error } = await sb
    .from("projects")
    .select("data")
    .in("share_code", cleanCodes);

  if (error || !Array.isArray(data)) return [];
  return data
    .map((row) => row?.data as Project | undefined)
    .filter((p): p is Project => Boolean(p && p.id && p.shareCode))
    .map(normalizeProject)
    .filter((p) => p.shareMode !== "private");
}

async function pushProjectToCloud(
  project: Project
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb) {
    return { ok: false, error: "Supabase is not configured" };
  }

  // Private projects stay strictly local in this browser — remove any prior cloud copy
  if (project.shareMode === "private") {
    try {
      await sb.from("projects").delete().eq("id", project.id);
    } catch {
      // Ignore delete failures if row did not exist or user is offline
    }
    removeCode(PENDING_SYNC_KEY, project.shareCode);
    return { ok: true };
  }

  // Strip browser-local origin field before storing remotely
  const { origin: _localOrigin, ...remotePayload } = project;
  void _localOrigin;

  const serializedSize = new TextEncoder().encode(
    JSON.stringify(remotePayload)
  ).length;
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
        data: remotePayload,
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

    removeCode(PENDING_SYNC_KEY, project.shareCode);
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
      if (!event.data || event.data.type !== "PROJECT_UPDATED") return;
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
          if (isOwnRevision("proj", incoming.shareCode, incoming.updatedAt)) return;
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
        if (isOwnRevision("proj", code, payload.updatedAt)) return;
        try {
          const remote = await fetchProjectRemote(code);
          if (!remote) return;
          if (isOwnRevision("proj", remote.shareCode, remote.updatedAt)) return;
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
 * Opens a shoot by share code with timestamp-aware conflict resolution,
 * and auto-saves any newly visited shared shoot to the visitor's browser workspace.
 */
export async function openProjectByShareCode(
  shareCode: string
): Promise<{ project: Project | null; savedFromShare: boolean }> {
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
          return { project: local, savedFromShare: false };
        }
      }

      if (remote && local) {
        const localMs = new Date(local.updatedAt).getTime() || 0;
        const remoteMs = new Date(remote.updatedAt).getTime() || 0;
        if (remoteMs >= localMs) {
          const saved = await saveProjectLocalOnly(remote).catch(() => remote);
          return { project: saved, savedFromShare: false };
        }
        await pushProjectToCloud(local);
        return { project: local, savedFromShare: false };
      }

      if (remote) {
        // First time this browser has opened someone else's shared shoot: pin it!
        markProjectAsShared(code);
        const saved = await saveProjectLocalOnly({
          ...remote,
          origin: "shared",
        }).catch(() => ({ ...remote, origin: "shared" as const }));
        broadcastProjectChange(saved.id, saved.shareCode, saved.updatedAt);
        return { project: saved, savedFromShare: true };
      }

      if (local) {
        await pushProjectToCloud(local);
        return { project: local, savedFromShare: false };
      }
    } catch {
      // Offline — fall through to local IndexedDB
    }
  }

  return { project: local, savedFromShare: false };
}

export async function getProjectByShareCode(
  shareCode: string
): Promise<Project | null> {
  const { project } = await openProjectByShareCode(shareCode);
  return project;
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

  recordOwnRevision("proj", updated.shareCode, updated.updatedAt);
  await saveProjectLocalOnly(updated);
  broadcastProjectChange(updated.id, updated.shareCode, updated.updatedAt);

  if (!isSupabaseConfigured) {
    return { project: updated, cloudSynced: false };
  }

  if (updated.shareMode === "private") {
    await pushProjectToCloud(updated);
    return { project: updated, cloudSynced: false };
  }

  const push = await pushProjectToCloud(updated);
  if (!push.ok) {
    addCode(PENDING_SYNC_KEY, updated.shareCode);
    return {
      project: updated,
      cloudSynced: false,
      cloudError: push.error,
    };
  }

  return { project: updated, cloudSynced: true };
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDB();
  // Lookup shareCode first so we can clear any shared/pending flags
  const existing = await new Promise<Project | null>((resolve) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve((req.result as Project) || null);
    req.onerror = () => resolve(null);
  });

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => {
      if (existing?.shareCode) {
        removeCode(SHARED_PROJECTS_KEY, existing.shareCode);
        removeCode(PENDING_SYNC_KEY, existing.shareCode);
      }
      broadcastProjectChange(id, "");
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
}

// ============================================================
// FOLDERS (Production Collections): Local IndexedDB + Cloud Sync
// ============================================================

async function saveFolderLocalOnly(folder: ProjectFolder): Promise<ProjectFolder> {
  const normalized = normalizeFolder(folder);
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FOLDERS_STORE, "readwrite");
    const store = tx.objectStore(FOLDERS_STORE);
    const req = store.put(normalized);
    req.onsuccess = () => resolve(normalized);
    req.onerror = () => reject(req.error);
  });
}

async function getFolderLocalById(id: string): Promise<ProjectFolder | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FOLDERS_STORE, "readonly");
    const req = tx.objectStore(FOLDERS_STORE).get(id);
    req.onsuccess = () => {
      const res = req.result as ProjectFolder | undefined;
      resolve(res ? normalizeFolder(res) : null);
    };
    req.onerror = () => reject(req.error);
  });
}

async function getFolderLocalByShareCode(
  shareCode: string
): Promise<ProjectFolder | null> {
  const code = shareCode.toUpperCase();
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FOLDERS_STORE, "readonly");
    const idx = tx.objectStore(FOLDERS_STORE).index("shareCode");
    const req = idx.get(code);
    req.onsuccess = () => {
      const res = req.result as ProjectFolder | undefined;
      resolve(res ? normalizeFolder(res) : null);
    };
    req.onerror = () => reject(req.error);
  });
}

async function fetchFolderRemote(
  shareCode: string
): Promise<ProjectFolder | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const code = shareCode.toUpperCase();
  const { data, error } = await sb
    .from("folders")
    .select("data")
    .eq("share_code", code)
    .maybeSingle();

  if (error || !data?.data) return null;
  const normalized = normalizeFolder(data.data as ProjectFolder);
  if (normalized.shareMode === "private") return null;
  return normalized;
}

async function fetchFoldersRemoteBatch(
  shareCodes: string[]
): Promise<ProjectFolder[]> {
  const sb = getSupabaseClient();
  if (!sb || shareCodes.length === 0) return [];
  const cleanCodes = Array.from(
    new Set(shareCodes.map((c) => c.toUpperCase()).filter(Boolean))
  ).slice(0, 60);
  if (cleanCodes.length === 0) return [];

  const { data, error } = await sb
    .from("folders")
    .select("data")
    .in("share_code", cleanCodes);

  if (error || !Array.isArray(data)) return [];
  return data
    .map((row) => row?.data as ProjectFolder | undefined)
    .filter((f): f is ProjectFolder => Boolean(f && f.id && f.shareCode))
    .map(normalizeFolder)
    .filter((f) => f.shareMode !== "private");
}

async function pushFolderToCloud(
  folder: ProjectFolder
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb) {
    return { ok: false, error: "Supabase is not configured" };
  }

  // Private folders stay strictly local — remove any prior cloud copy
  if (folder.shareMode === "private") {
    try {
      await sb.from("folders").delete().eq("id", folder.id);
    } catch {
      // Ignore delete failures if row did not exist or user is offline
    }
    removeCode(PENDING_FOLDER_SYNC_KEY, folder.shareCode);
    return { ok: true };
  }

  const { origin: _localOrigin, ...remotePayload } = folder;
  void _localOrigin;

  const serializedSize = new TextEncoder().encode(
    JSON.stringify(remotePayload)
  ).length;
  if (serializedSize >= 95000) {
    return {
      ok: false,
      error: "Folder metadata exceeded the 100KB cloud limit.",
    };
  }

  try {
    const { error } = await sb.from("folders").upsert(
      {
        id: folder.id,
        share_code: folder.shareCode.toUpperCase(),
        share_mode: folder.shareMode,
        data: remotePayload,
        updated_at: folder.updatedAt,
      },
      { onConflict: "id" }
    );

    if (error) {
      const msg = error.message || "Folder cloud sync failed.";
      if (msg.toLowerCase().includes("folders") && msg.toLowerCase().includes("does not exist")) {
        return {
          ok: false,
          error:
            "Saved locally. Run the updated supabase/schema.sql in Supabase SQL Editor to enable online folder sharing.",
        };
      }
      return { ok: false, error: msg };
    }

    removeCode(PENDING_FOLDER_SYNC_KEY, folder.shareCode);
    await notifyFolderCloudPeers(folder.shareCode, folder.updatedAt);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Network error during folder sync",
    };
  }
}

export async function listFolders(): Promise<ProjectFolder[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FOLDERS_STORE, "readonly");
    const req = tx.objectStore(FOLDERS_STORE).getAll();
    req.onsuccess = () => {
      const items = ((req.result as ProjectFolder[]) || []).map(normalizeFolder);
      items.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function createFolder(input: {
  name: string;
  description?: string;
  color?: FolderColor;
  ownerName?: string;
  projectShareCodes?: string[];
}): Promise<SaveFolderResult> {
  const now = new Date().toISOString();
  const folder: ProjectFolder = normalizeFolder({
    id: generateId("fld"),
    name: input.name.trim() || "New Folder",
    description: (input.description || "").trim(),
    color: input.color || "blue",
    shareCode: generateShareCode(),
    shareMode: "edit",
    projectShareCodes: input.projectShareCodes || [],
    ownerName: input.ownerName,
    origin: "owned",
    createdAt: now,
    updatedAt: now,
  });
  return saveFolderWithStatus(folder);
}

export async function saveFolderWithStatus(
  folder: ProjectFolder
): Promise<SaveFolderResult> {
  const updated = normalizeFolder({
    ...folder,
    updatedAt: new Date().toISOString(),
  });

  recordOwnRevision("fld", updated.shareCode, updated.updatedAt);
  await saveFolderLocalOnly(updated);
  broadcastFolderChange(updated.id, updated.shareCode, updated.updatedAt);

  if (!isSupabaseConfigured) {
    return { folder: updated, cloudSynced: false };
  }

  if (updated.shareMode === "private") {
    await pushFolderToCloud(updated);
    return { folder: updated, cloudSynced: false };
  }

  const push = await pushFolderToCloud(updated);
  if (!push.ok) {
    addCode(PENDING_FOLDER_SYNC_KEY, updated.shareCode);
    return {
      folder: updated,
      cloudSynced: false,
      cloudError: push.error,
    };
  }

  return { folder: updated, cloudSynced: true };
}

export async function deleteFolderLocal(id: string): Promise<void> {
  const existing = await getFolderLocalById(id).catch(() => null);
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FOLDERS_STORE, "readwrite");
    const req = tx.objectStore(FOLDERS_STORE).delete(id);
    req.onsuccess = () => {
      if (existing?.shareCode) {
        removeCode(SHARED_FOLDERS_KEY, existing.shareCode);
        removeCode(PENDING_FOLDER_SYNC_KEY, existing.shareCode);
      }
      broadcastFolderChange(id, "");
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
}

export async function toggleProjectInFolder(
  folderId: string,
  projectShareCode: string
): Promise<SaveFolderResult | null> {
  const folder = await getFolderLocalById(folderId);
  if (!folder) return null;
  const code = projectShareCode.toUpperCase();
  const exists = folder.projectShareCodes.includes(code);
  const nextCodes = exists
    ? folder.projectShareCodes.filter((c) => c !== code)
    : [...folder.projectShareCodes, code];

  // Make sure the shoot itself is pushed to cloud if added to a folder
  if (!exists && isSupabaseConfigured) {
    const localProj = await getProjectLocalByShareCode(code).catch(() => null);
    if (localProj) {
      pushProjectToCloud(localProj).catch(() => {});
    }
  }

  return saveFolderWithStatus({
    ...folder,
    projectShareCodes: nextCodes,
  });
}

export async function addProjectToFolder(
  folderId: string,
  projectShareCode: string
): Promise<SaveFolderResult | null> {
  const folder = await getFolderLocalById(folderId);
  if (!folder) return null;
  const code = projectShareCode.toUpperCase();
  if (folder.projectShareCodes.includes(code)) {
    return { folder, cloudSynced: true };
  }
  return saveFolderWithStatus({
    ...folder,
    projectShareCodes: [...folder.projectShareCodes, code],
  });
}

/**
 * Opens a shared folder by share code, auto-saves the folder to the visitor's browser,
 * and pulls all shoots inside it (caching them locally for offline viewing).
 */
export async function openFolderByShareCode(shareCode: string): Promise<{
  folder: ProjectFolder | null;
  projects: Project[];
  savedFromShare: boolean;
}> {
  const code = shareCode.toUpperCase();
  const local = await getFolderLocalByShareCode(code).catch(() => null);
  let resolved: ProjectFolder | null = local;
  let savedFromShare = false;

  if (isSupabaseConfigured) {
    try {
      const remote = await fetchFolderRemote(code);

      if (local && hasPendingFolderCloudSync(code)) {
        const localMs = new Date(local.updatedAt).getTime() || 0;
        const remoteMs = remote ? new Date(remote.updatedAt).getTime() || 0 : 0;
        if (!remote || localMs >= remoteMs) {
          await pushFolderToCloud(local);
          resolved = local;
        } else {
          resolved = await saveFolderLocalOnly(remote).catch(() => remote);
        }
      } else if (remote && local) {
        const localMs = new Date(local.updatedAt).getTime() || 0;
        const remoteMs = new Date(remote.updatedAt).getTime() || 0;
        if (remoteMs >= localMs) {
          resolved = await saveFolderLocalOnly(remote).catch(() => remote);
        } else {
          await pushFolderToCloud(local);
          resolved = local;
        }
      } else if (remote) {
        markFolderAsShared(code);
        resolved = await saveFolderLocalOnly({
          ...remote,
          origin: "shared",
        }).catch(() => ({ ...remote, origin: "shared" as const }));
        broadcastFolderChange(resolved.id, resolved.shareCode, resolved.updatedAt);
        savedFromShare = true;
      } else if (local) {
        await pushFolderToCloud(local);
        resolved = local;
      }
    } catch {
      // Offline — fall back to local folder
    }
  }

  if (!resolved) {
    return { folder: null, projects: [], savedFromShare: false };
  }

  // Gather all shoots inside this folder (combine local + remote batch)
  const localAll = await listProjects().catch(() => []);
  const localMap = new Map(localAll.map((p) => [p.shareCode.toUpperCase(), p]));

  if (isSupabaseConfigured && resolved.projectShareCodes.length > 0) {
    try {
      const remoteProjects = await fetchProjectsRemoteBatch(
        resolved.projectShareCodes
      );
      for (const remoteProj of remoteProjects) {
        const pCode = remoteProj.shareCode.toUpperCase();
        const existingLocal = localMap.get(pCode);
        if (!existingLocal) {
          markProjectAsShared(pCode);
          const saved = await saveProjectLocalOnly({
            ...remoteProj,
            origin: "shared",
          }).catch(() => ({ ...remoteProj, origin: "shared" as const }));
          localMap.set(pCode, saved);
        } else if (!hasPendingCloudSync(pCode)) {
          const localMs = new Date(existingLocal.updatedAt).getTime() || 0;
          const remoteMs = new Date(remoteProj.updatedAt).getTime() || 0;
          if (remoteMs > localMs) {
            const saved = await saveProjectLocalOnly(remoteProj).catch(
              () => remoteProj
            );
            localMap.set(pCode, saved);
          }
        }
      }
    } catch {
      // Offline — use cached projects
    }
  }

  const folderProjects = resolved.projectShareCodes
    .map((c) => localMap.get(c.toUpperCase()))
    .filter((p): p is Project => Boolean(p));

  return {
    folder: resolved,
    projects: folderProjects,
    savedFromShare,
  };
}

export function subscribeFolderChanges(
  onMessage: (payload: {
    type: string;
    folderId?: string;
    shareCode?: string;
    folder?: ProjectFolder;
  }) => void,
  folderCodeFilter?: string
): () => void {
  const cleanups: (() => void)[] = [];

  const ch = getSyncChannel();
  if (ch) {
    const handler = (event: MessageEvent) => {
      if (!event.data || event.data.type !== "FOLDER_UPDATED") return;
      if (event.data.senderId === TAB_CLIENT_ID) return;
      onMessage(event.data);
    };
    ch.addEventListener("message", handler);
    cleanups.push(() => {
      ch.removeEventListener("message", handler);
      ch.close();
    });
  }

  const sb = getSupabaseClient();
  if (sb && folderCodeFilter) {
    const code = folderCodeFilter.toUpperCase();
    const channel = sb
      .channel(`folder-sync-${code}`, {
        config: { broadcast: { self: false } },
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "folders",
          filter: `share_code=eq.${code}`,
        },
        (payload) => {
          const row = payload.new as { data?: ProjectFolder } | undefined;
          if (!row?.data) return;
          const incoming = normalizeFolder(row.data);
          if (isOwnRevision("fld", incoming.shareCode, incoming.updatedAt)) return;
          saveFolderLocalOnly(incoming).catch(() => {});
          onMessage({
            type: "FOLDER_UPDATED",
            folderId: incoming.id,
            shareCode: incoming.shareCode,
            folder: incoming,
          });
        }
      )
      .on("broadcast", { event: "folder_sync" }, async ({ payload }) => {
        if (!payload || payload.senderId === TAB_CLIENT_ID) return;
        if (isOwnRevision("fld", code, payload.updatedAt)) return;
        try {
          const remote = await fetchFolderRemote(code);
          if (!remote) return;
          if (isOwnRevision("fld", remote.shareCode, remote.updatedAt)) return;
          await saveFolderLocalOnly(remote).catch(() => {});
          onMessage({
            type: "FOLDER_UPDATED",
            folderId: remote.id,
            shareCode: remote.shareCode,
            folder: remote,
          });
        } catch {
          // ignore transient error
        }
      })
      .subscribe();

    activeFolderSyncChannels.set(code, channel);

    cleanups.push(() => {
      if (activeFolderSyncChannels.get(code) === channel) {
        activeFolderSyncChannels.delete(code);
      }
      sb.removeChannel(channel);
    });
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}

/**
 * Resolves whether a raw 12-char share code belongs to a shoot or a folder.
 */
export async function resolveShareCodeType(
  shareCode: string
): Promise<"project" | "folder" | null> {
  const code = shareCode.toUpperCase();
  const [localFolder, localProj] = await Promise.all([
    getFolderLocalByShareCode(code).catch(() => null),
    getProjectLocalByShareCode(code).catch(() => null),
  ]);
  if (localFolder) return "folder";
  if (localProj) return "project";

  if (isSupabaseConfigured) {
    const [remoteFolder, remoteProj] = await Promise.all([
      fetchFolderRemote(code).catch(() => null),
      fetchProjectRemote(code).catch(() => null),
    ]);
    if (remoteFolder) return "folder";
    if (remoteProj) return "project";
  }

  return null;
}

/**
 * Refreshes all locally saved folders & projects (including "Shared With Me" items)
 * from Supabase in two lightweight batched queries so returning crew always see
 * the latest edits and newly added folder shoots without needing a new share link.
 */
export async function refreshSavedCloudItems(): Promise<{
  updatedProjects: number;
  updatedFolders: number;
}> {
  if (!isSupabaseConfigured) return { updatedProjects: 0, updatedFolders: 0 };

  let updatedFolders = 0;
  let updatedProjects = 0;

  try {
    const [localFolders, localProjects] = await Promise.all([
      listFolders().catch(() => []),
      listProjects().catch(() => []),
    ]);

    const folderCodes = localFolders.map((f) => f.shareCode);
    const localFolderMap = new Map(
      localFolders.map((f) => [f.shareCode.toUpperCase(), f])
    );

    const extraProjectCodes = new Set<string>(
      localProjects.map((p) => p.shareCode.toUpperCase())
    );

    if (folderCodes.length > 0) {
      const remoteFolders = await fetchFoldersRemoteBatch(folderCodes);
      for (const rf of remoteFolders) {
        const fCode = rf.shareCode.toUpperCase();
        const lf = localFolderMap.get(fCode);
        if (lf && !hasPendingFolderCloudSync(fCode)) {
          const localMs = new Date(lf.updatedAt).getTime() || 0;
          const remoteMs = new Date(rf.updatedAt).getTime() || 0;
          if (remoteMs > localMs) {
            await saveFolderLocalOnly(rf).catch(() => {});
            updatedFolders++;
          }
        }
        rf.projectShareCodes.forEach((c) => extraProjectCodes.add(c.toUpperCase()));
      }
    }

    // Also include codes from local folders
    localFolders.forEach((lf) =>
      lf.projectShareCodes.forEach((c) => extraProjectCodes.add(c.toUpperCase()))
    );

    const localProjMap = new Map(
      localProjects.map((p) => [p.shareCode.toUpperCase(), p])
    );

    if (extraProjectCodes.size > 0) {
      const remoteProjects = await fetchProjectsRemoteBatch(
        Array.from(extraProjectCodes)
      );
      for (const rp of remoteProjects) {
        const pCode = rp.shareCode.toUpperCase();
        const lp = localProjMap.get(pCode);
        if (!lp) {
          // Newly added shoot inside a saved shared folder!
          markProjectAsShared(pCode);
          await saveProjectLocalOnly({ ...rp, origin: "shared" }).catch(() => {});
          updatedProjects++;
        } else if (!hasPendingCloudSync(pCode)) {
          const localMs = new Date(lp.updatedAt).getTime() || 0;
          const remoteMs = new Date(rp.updatedAt).getTime() || 0;
          if (remoteMs > localMs) {
            await saveProjectLocalOnly(rp).catch(() => {});
            updatedProjects++;
          }
        }
      }
    }
  } catch {
    // Offline — ignore silently
  }

  return { updatedProjects, updatedFolders };
}

/**
 * Retries any locally queued cloud saves (both projects and folders) when the
 * browser comes back online or the user taps Retry Sync.
 */
export async function flushPendingCloudSyncs(): Promise<{
  syncedCount: number;
  failedCount: number;
}> {
  if (!isSupabaseConfigured) return { syncedCount: 0, failedCount: 0 };
  let syncedCount = 0;
  let failedCount = 0;

  const pendingProjects = Array.from(readCodeSet(PENDING_SYNC_KEY));
  for (const code of pendingProjects) {
    const local = await getProjectLocalByShareCode(code).catch(() => null);
    if (!local) {
      removeCode(PENDING_SYNC_KEY, code);
      continue;
    }
    const push = await pushProjectToCloud(local);
    if (push.ok) syncedCount++;
    else failedCount++;
  }

  const pendingFolders = Array.from(readCodeSet(PENDING_FOLDER_SYNC_KEY));
  for (const code of pendingFolders) {
    const local = await getFolderLocalByShareCode(code).catch(() => null);
    if (!local) {
      removeCode(PENDING_FOLDER_SYNC_KEY, code);
      continue;
    }
    const push = await pushFolderToCloud(local);
    if (push.ok) syncedCount++;
    else failedCount++;
  }

  return { syncedCount, failedCount };
}

// ============================================================
// IDs, JSON Export & Full Workspace Backup / Restore
// ============================================================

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

export async function exportWorkspaceBackup(
  profile: FriendProfile | null
): Promise<void> {
  const [projects, folders] = await Promise.all([
    listProjects(),
    listFolders(),
  ]);
  const payload = {
    format: "plan-first-workspace-v1",
    exportedAt: new Date().toISOString(),
    profile,
    folders,
    projects,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `plan-first-workspace-${new Date().toISOString().slice(0, 10)}.json`;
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

/**
 * Supports importing EITHER a single exported shoot JSON OR a full workspace backup JSON
 * (profile + folders + shoots).
 */
export async function parseAndImportAnyJson(file: File): Promise<
  | { kind: "project"; project: Project }
  | {
      kind: "workspace";
      importedProjects: number;
      importedFolders: number;
      profile: FriendProfile | null;
    }
> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Record<string, unknown>;

  if (
    parsed &&
    parsed.format === "plan-first-workspace-v1" &&
    Array.isArray(parsed.projects)
  ) {
    let importedProjects = 0;
    let importedFolders = 0;
    let restoredProfile: FriendProfile | null = null;

    if (
      parsed.profile &&
      typeof parsed.profile === "object" &&
      typeof (parsed.profile as FriendProfile).name === "string"
    ) {
      const p = parsed.profile as Partial<FriendProfile>;
      restoredProfile = {
        id: typeof p.id === "string" && p.id ? p.id : generateId("crew"),
        name: String(p.name).trim().slice(0, 24) || "Crew Member",
        avatarType: p.avatarType === "image" ? "image" : "preset",
        avatarValue: typeof p.avatarValue === "string" ? p.avatarValue : "director",
        color: typeof p.color === "string" ? p.color : "#2563EB",
      };
      saveFriendProfile(restoredProfile);
    }

    const rawProjects = (parsed.projects as Partial<Project>[]).slice(0, 100);
    for (const raw of rawProjects) {
      if (!raw || typeof raw.title !== "string" || !Array.isArray(raw.scenes)) {
        continue;
      }
      const now = new Date().toISOString();
      const code =
        typeof raw.shareCode === "string" && raw.shareCode.trim().length >= 6
          ? raw.shareCode.trim().toUpperCase()
          : generateShareCode();
      if (raw.origin === "shared") {
        markProjectAsShared(code);
      }
      const proj = normalizeProject({
        id: typeof raw.id === "string" && raw.id ? raw.id : generateId("proj"),
        title: raw.title,
        logline: raw.logline || "",
        fullScript: raw.fullScript || "",
        shareCode: code,
        shareMode: raw.shareMode || "edit",
        passcode: raw.passcode || "",
        shootDate: raw.shootDate || now.slice(0, 10),
        cameraProfile: raw.cameraProfile || "4K 24p · 1/50",
        targetLut: raw.targetLut || "Neutral Rec.709",
        scenes: raw.scenes || [],
        shots: raw.shots || [],
        references: raw.references || [],
        prepItems: raw.prepItems || [],
        colorPalette: raw.colorPalette || [],
        budgetCap: raw.budgetCap || 0,
        budgetItems: raw.budgetItems || [],
        createdAt: raw.createdAt || now,
        updatedAt: raw.updatedAt || now,
      });
      await saveProjectLocalOnly(proj);
      importedProjects++;
    }

    const rawFolders = Array.isArray(parsed.folders)
      ? (parsed.folders as Partial<ProjectFolder>[]).slice(0, 60)
      : [];
    for (const rawF of rawFolders) {
      if (!rawF || typeof rawF.name !== "string") continue;
      const now = new Date().toISOString();
      const code =
        typeof rawF.shareCode === "string" && rawF.shareCode.trim().length >= 6
          ? rawF.shareCode.trim().toUpperCase()
          : generateShareCode();
      if (rawF.origin === "shared") {
        markFolderAsShared(code);
      }
      const fld = normalizeFolder({
        id: typeof rawF.id === "string" && rawF.id ? rawF.id : generateId("fld"),
        name: rawF.name,
        description: rawF.description || "",
        color: (rawF.color as FolderColor) || "blue",
        shareCode: code,
        shareMode: rawF.shareMode || "edit",
        projectShareCodes: Array.isArray(rawF.projectShareCodes)
          ? rawF.projectShareCodes
          : [],
        ownerName: rawF.ownerName,
        createdAt: rawF.createdAt || now,
        updatedAt: rawF.updatedAt || now,
      });
      await saveFolderLocalOnly(fld);
      importedFolders++;
    }

    broadcastProjectChange("", "");
    broadcastFolderChange("", "");

    return {
      kind: "workspace",
      importedProjects,
      importedFolders,
      profile: restoredProfile,
    };
  }

  // Fallback: single project JSON
  const project = await parseImportedProject(file);
  await saveProject(project);
  return { kind: "project", project };
}

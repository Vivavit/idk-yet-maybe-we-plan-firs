"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  FolderOpen,
  Plus,
  Share2,
  Sun,
  Moon,
  Search,
  Film,
  Check,
  X,
  FolderPlus,
} from "lucide-react";
import { Project, ProjectFolder, ShareMode } from "@/lib/types";
import {
  openFolderByShareCode,
  saveFolderWithStatus,
  subscribeFolderChanges,
  listProjects,
  saveProject,
  toggleProjectInFolder,
  requestPersistentStorage,
} from "@/lib/db";
import { createBlankProject } from "@/lib/starter";
import {
  FriendProfile,
  loadFriendProfile,
  saveFriendProfile,
} from "@/lib/profile";
import { getFolderColorMeta } from "@/lib/folderColors";
import { useTheme } from "@/lib/theme";
import { AppLogo, CuteEmptyClappy, CuteThemeIcon, FolderShootCard } from "@/components/AppIcons";
import { FolderShareModal } from "@/components/FolderShareModal";
import { FriendAvatar, ProfileModal } from "@/components/ProfileModal";
import { CuteTransitionLoader } from "@/components/CuteTransitionLoader";

const SPRING = { type: "spring" as const, stiffness: 380, damping: 30 };

export default function SharedFolderPage() {
  const params = useParams<{ folderCode: string }>();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();

  const folderCode = String(params?.folderCode || "").toUpperCase();
  const [folder, setFolder] = useState<ProjectFolder | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [allLocalProjects, setAllLocalProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [savedNotice, setSavedNotice] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);
  const [showNewShoot, setShowNewShoot] = useState(false);
  const [showAddExisting, setShowAddExisting] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCamera, setNewCamera] = useState("Sony ZV-E10 · 4K 24p · Cine2");

  const [profile, setProfile] = useState<FriendProfile | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [openingShootTitle, setOpeningShootTitle] = useState<string | null>(
    null
  );

  useEffect(() => {
    const t = setTimeout(() => setIntroDone(true), 380);
    return () => clearTimeout(t);
  }, [folderCode]);

  const openShootWithTransition = (code: string, title: string) => {
    setOpeningShootTitle(title);
    setTimeout(() => {
      router.push(`/p/${code}`);
    }, 180);
  };

  useEffect(() => {
    requestPersistentStorage();
    setProfile(loadFriendProfile());
  }, []);

  const loadFolder = useCallback(async () => {
    if (!folderCode) return;
    try {
      const [{ folder: found, projects: items, savedFromShare }, localAll] =
        await Promise.all([
          openFolderByShareCode(folderCode),
          listProjects().catch(() => []),
        ]);

      setAllLocalProjects(localAll);
      if (found) {
        setFolder(found);
        setProjects(items);
        setNotFound(false);
        if (savedFromShare) {
          setSavedNotice(true);
        }
      } else {
        setNotFound(true);
      }
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [folderCode]);

  useEffect(() => {
    loadFolder();
  }, [loadFolder]);

  // Live Realtime folder updates
  useEffect(() => {
    if (!folderCode) return;
    const unsub = subscribeFolderChanges((msg) => {
      if (msg.shareCode && msg.shareCode.toUpperCase() === folderCode) {
        loadFolder();
      }
    }, folderCode);

    const onVisible = () => {
      if (document.visibilityState === "visible") loadFolder();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsub();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [folderCode, loadFolder]);

  const handleModeChange = async (mode: ShareMode) => {
    if (!folder) return;
    const next = { ...folder, shareMode: mode };
    setFolder(next);
    const res = await saveFolderWithStatus(next);
    setSyncError(res.cloudError || null);
  };

  const handleCreateShootInFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folder || folder.shareMode === "view") return;
    const proj = createBlankProject(newTitle.trim() || "Untitled Shoot");
    if (newCamera.trim()) proj.cameraProfile = newCamera.trim();
    await saveProject(proj);

    const updatedFolder: ProjectFolder = {
      ...folder,
      projectShareCodes: [...folder.projectShareCodes, proj.shareCode],
    };
    const res = await saveFolderWithStatus(updatedFolder);
    setFolder(res.folder);
    setSyncError(res.cloudError || null);
    setShowNewShoot(false);
    setNewTitle("");
    openShootWithTransition(proj.shareCode, proj.title);
  };

  const handleToggleShoot = async (projectShareCode: string) => {
    if (!folder || folder.shareMode === "view") return;
    const res = await toggleProjectInFolder(folder.id, projectShareCode);
    if (res) {
      setFolder(res.folder);
      setSyncError(res.cloudError || null);
      loadFolder();
    }
  };

  const handleProfileSave = (next: FriendProfile) => {
    saveFriendProfile(next);
    setProfile(next);
    setShowProfileModal(false);
  };

  if (loading || !introDone) {
    return (
      <CuteTransitionLoader
        kind="folder"
        title={folder?.name || "Opening Folder"}
      />
    );
  }

  if (notFound || !folder) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={SPRING}
          className="surface-card max-w-sm rounded-[28px] p-8"
        >
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-secondary)]">
            Folder {folderCode}
          </p>
          <h1 className="mt-2 text-[22px] font-semibold tracking-[-0.02em]">
            Folder not found
          </h1>
          <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
            This folder isn&apos;t available yet. Ask the creator to check that it isn&apos;t set to Private and that Supabase folders are enabled.
          </p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mt-6 rounded-full bg-[var(--anchor-bg)] px-5 py-2.5 text-[13px] font-medium text-[var(--anchor-text)]"
          >
            Back to Dashboard
          </button>
        </motion.div>
      </div>
    );
  }

  const readOnly = folder.shareMode === "view";
  const colorMeta = getFolderColorMeta(folder.color);
  const filteredProjects = projects.filter((p) =>
    p.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );
  const unassignedLocalProjects = allLocalProjects.filter(
    (p) => !folder.projectShareCodes.includes(p.shareCode.toUpperCase())
  );

  return (
    <div className="min-h-screen p-3 sm:p-5 lg:p-6">
      <div className="mx-auto max-w-[1360px] space-y-5">
        {/* Clean Top Navigation Bar */}
        <header className="glass-surface sticky top-3 z-30 flex items-center justify-between gap-4 rounded-full px-3.5 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => router.push("/")}
              className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </button>
            <span className="h-4 w-px bg-[var(--border-hairline)]" />
            <AppLogo className="h-7 w-7 rounded-[9px]" />
            <span className="truncate text-[14px] font-semibold tracking-[-0.01em]">
              {folder.name}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="flex items-center gap-2 rounded-full bg-[var(--bg-subtle)] py-1 pl-1 pr-3 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] whitespace-nowrap"
            >
              {profile ? (
                <>
                  <FriendAvatar profile={profile} size="xs" />
                  <span className="hidden sm:inline">{profile.name}</span>
                </>
              ) : (
                <span className="px-2">Set Name</span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <CuteThemeIcon theme={theme} />
            </button>

            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => setShowShare(true)}
              className="flex h-8 items-center gap-1.5 rounded-full bg-[var(--anchor-bg)] px-3.5 text-[12px] font-medium text-[var(--anchor-text)] transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share Folder
            </motion.button>
          </div>
        </header>

        {/* Auto-Saved Shared Folder Toast Banner */}
        <AnimatePresence>
          {savedNotice && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="surface-card flex items-center justify-between gap-3 rounded-[20px] px-4 py-3 text-[13px] text-[var(--text-primary)]"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span>
                  Saved to your workspace under <strong>Shared With Me</strong> — you can open this folder anytime from your Dashboard without needing the link again.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSavedNotice(false)}
                aria-label="Dismiss notice"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Folder Workspace Surface */}
        <main className="surface-card rounded-[28px] p-5 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex items-start gap-4">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
                style={{
                  backgroundColor: colorMeta.softBg,
                  color: colorMeta.dot,
                }}
              >
                <FolderOpen className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                  <span className="font-mono font-medium text-[var(--accent)]">
                    {folder.shareCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {projects.length} {projects.length === 1 ? "shoot" : "shoots"}
                  </span>
                  {folder.ownerName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Created by {folder.ownerName}</span>
                    </>
                  )}
                  {readOnly && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>View-only</span>
                    </>
                  )}
                </div>
                <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.025em] sm:text-[32px]">
                  {folder.name}
                </h1>
                {folder.description && (
                  <p className="mt-1 max-w-2xl text-[14px] text-[var(--text-secondary)]">
                    {folder.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter shoots..."
                  className="h-10 w-44 rounded-full bg-[var(--bg-subtle)] pl-9 pr-4 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                />
              </div>

              {!readOnly && unassignedLocalProjects.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAddExisting(true)}
                  className="flex h-10 items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-4 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] whitespace-nowrap"
                >
                  <FolderPlus className="h-4 w-4" />
                  Add Existing
                </button>
              )}

              {!readOnly && (
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => setShowNewShoot(true)}
                  className="flex h-10 items-center gap-1.5 rounded-full bg-[var(--anchor-bg)] px-5 text-[13px] font-medium text-[var(--anchor-text)] transition-opacity hover:opacity-90 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  New Shoot
                </motion.button>
              )}
            </div>
          </div>

          {/* Shoots Grid */}
          <div className="mt-8">
            {filteredProjects.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-[24px] bg-[var(--bg-subtle)] px-6 py-20 text-center">
                <CuteEmptyClappy variant="folder" />
                <p className="text-[16px] font-semibold">
                  {projects.length === 0
                    ? "No shoots in this folder yet"
                    : "No matching shoots"}
                </p>
                <p className="mt-1.5 max-w-sm text-[13px] text-[var(--text-secondary)]">
                  {readOnly
                    ? "When the creator adds shoots to this folder, they will appear here automatically."
                    : "Create a new shoot directly in this folder or add an existing shoot from your workspace."}
                </p>
                {!readOnly && projects.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setShowNewShoot(true)}
                    className="mt-6 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-5 py-2.5 text-[13px] font-medium text-white shadow-[0_8px_20px_rgba(37,99,235,0.28)]"
                  >
                    Create First Shoot
                  </button>
                )}
              </div>
            ) : (
              <motion.div
                layout
                className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
              >
                <AnimatePresence mode="popLayout">
                  {filteredProjects.map((proj, idx) => {
                    const filmedCount = proj.shots.filter((s) => s.isFilmed).length;
                    return (
                      <FolderShootCard
                        key={proj.id}
                        index={idx}
                        title={proj.title}
                        shareCode={proj.shareCode}
                        sceneCount={proj.scenes.length}
                        filmedCount={filmedCount}
                        totalShots={proj.shots.length}
                        cameraProfile={proj.cameraProfile}
                        isShared={proj.origin === "shared"}
                        onClick={() =>
                          openShootWithTransition(proj.shareCode, proj.title)
                        }
                        onDelete={
                          readOnly
                            ? undefined
                            : (e) => {
                                e.stopPropagation();
                                handleToggleShoot(proj.shareCode);
                              }
                        }
                        deleteLabel="Remove"
                      />
                    );
                  })}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        </main>
      </div>

      {/* Share Folder Modal */}
      <AnimatePresence>
        {showShare && (
          <FolderShareModal
            folder={folder}
            projectCount={projects.length}
            syncError={syncError}
            onChangeMode={handleModeChange}
            onClose={() => setShowShare(false)}
          />
        )}
      </AnimatePresence>

      {/* New Shoot in Folder Modal */}
      <AnimatePresence>
        {showNewShoot && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setShowNewShoot(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={SPRING}
              onClick={(e) => e.stopPropagation()}
              className="glass-modal w-full max-w-md rounded-[28px] p-7"
            >
              <h2 className="text-[19px] font-semibold tracking-[-0.02em]">
                New Shoot in {folder.name}
              </h2>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                Automatically shared with everyone who has this folder link.
              </p>

              <form onSubmit={handleCreateShootInFolder} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Project Title
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., Episode 2 — Rooftop Chase"
                    className="w-full rounded-[16px] bg-[var(--bg-subtle)] px-4 py-3 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Camera Profile
                  </label>
                  <input
                    type="text"
                    value={newCamera}
                    onChange={(e) => setNewCamera(e.target.value)}
                    placeholder="Sony ZV-E10 · 4K 24p · Cine2"
                    className="w-full rounded-[16px] bg-[var(--bg-subtle)] px-4 py-3 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewShoot(false)}
                    className="rounded-full px-4 py-2.5 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-full bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-5 py-2.5 text-[13px] font-medium text-white shadow-[0_8px_20px_rgba(37,99,235,0.28)]"
                  >
                    Create Shoot
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Existing Local Shoots Modal */}
      <AnimatePresence>
        {showAddExisting && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setShowAddExisting(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={SPRING}
              onClick={(e) => e.stopPropagation()}
              className="glass-modal max-h-[80vh] w-full max-w-md overflow-hidden rounded-[28px]"
            >
              <div className="flex items-center justify-between border-b hairline-divider px-6 py-4">
                <div>
                  <h2 className="text-[17px] font-semibold tracking-[-0.015em]">
                    Add Shoots to Folder
                  </h2>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    Pick shoots from your workspace
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddExisting(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="max-h-[55vh] space-y-2 overflow-y-auto p-5">
                {unassignedLocalProjects.length === 0 ? (
                  <p className="py-8 text-center text-[13px] text-[var(--text-secondary)]">
                    All of your local shoots are already in this folder.
                  </p>
                ) : (
                  unassignedLocalProjects.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleToggleShoot(p.shareCode)}
                      className="flex w-full items-center justify-between gap-3 rounded-[16px] bg-[var(--bg-subtle)] px-4 py-3 text-left transition-colors hover:bg-[var(--accent-soft)]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium text-[var(--text-primary)]">
                          {p.title}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                          {p.shareCode} · {p.scenes.length} scenes · {p.shots.length} shots
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[var(--bg-surface-solid)] px-3 py-1 text-[12px] font-medium text-[var(--accent)]">
                        Add
                      </span>
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Profile Modal */}
      <AnimatePresence>
        {showProfileModal && (
          <ProfileModal
            initialProfile={profile}
            canDismiss={true}
            onSave={handleProfileSave}
            onClose={() => setShowProfileModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Cute Clappy Outbound Transition Overlay */}
      <AnimatePresence>
        {openingShootTitle && (
          <CuteTransitionLoader
            overlay
            kind="shoot"
            title={openingShootTitle}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Sun,
  Moon,
  Upload,
  Download,
  Film,
  Sparkles,
  Search,
  FolderOpen,
  FolderPlus,
  CheckCircle2,
  Database,
  Users,
  Share2,
  ExternalLink,
  Check,
  X,
  RefreshCw,
  Pencil,
  Trash2,
} from "lucide-react";
import { FolderColor, Project, ProjectFolder, ShareMode } from "@/lib/types";
import {
  listProjects,
  listFolders,
  saveProject,
  deleteProject,
  createFolder,
  saveFolderWithStatus,
  deleteFolderLocal,
  toggleProjectInFolder,
  resolveShareCodeType,
  parseAndImportAnyJson,
  exportWorkspaceBackup,
  subscribeProjectChanges,
  subscribeFolderChanges,
  flushPendingCloudSyncs,
  refreshSavedCloudItems,
  requestPersistentStorage,
} from "@/lib/db";
import {
  FriendProfile,
  loadFriendProfile,
  saveFriendProfile,
} from "@/lib/profile";
import {
  FOLDER_COLOR_OPTIONS,
  getFolderColorMeta,
} from "@/lib/folderColors";
import { createBlankProject, createStarterProject } from "@/lib/starter";
import { useTheme } from "@/lib/theme";
import { AppLogo, CuteEmptyClappy, CuteSlateBuddy, CuteThemeIcon, FolderShootCard } from "@/components/AppIcons";
import { FriendAvatar, ProfileModal } from "@/components/ProfileModal";
import { FolderShareModal } from "@/components/FolderShareModal";
import { CuteTransitionLoader } from "@/components/CuteTransitionLoader";

const SPRING = { type: "spring" as const, stiffness: 380, damping: 32 };

type DashboardView =
  | { kind: "all" }
  | { kind: "owned" }
  | { kind: "shared" }
  | { kind: "folder"; folderId: string };

export default function DashboardPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();

  const [projects, setProjects] = useState<Project[]>([]);
  const [folders, setFolders] = useState<ProjectFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [view, setView] = useState<DashboardView>({ kind: "all" });
  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Crew Profile (persisted in browser localStorage)
  const [profile, setProfile] = useState<FriendProfile | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);

  // Modals
  const [showNewModal, setShowNewModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCamera, setNewCamera] = useState("Sony ZV-E10 · 4K 24p · Cine2");
  const [newProjectFolderId, setNewProjectFolderId] = useState<string>("");

  const [showFolderModal, setShowFolderModal] = useState(false);
  const [editingFolder, setEditingFolder] = useState<ProjectFolder | null>(null);
  const [folderName, setFolderName] = useState("");
  const [folderDesc, setFolderDesc] = useState("");
  const [folderColor, setFolderColor] = useState<FolderColor>("blue");

  const [sharingFolder, setSharingFolder] = useState<ProjectFolder | null>(null);
  const [folderSyncError, setFolderSyncError] = useState<string | null>(null);
  const [assigningProject, setAssigningProject] = useState<Project | null>(null);
  const [confirmDeleteFolderId, setConfirmDeleteFolderId] = useState<string | null>(null);

  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [openingTarget, setOpeningTarget] = useState<{
    title: string;
    kind: "shoot" | "folder";
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const navigateWithTransition = useCallback(
    (url: string, title: string, kind: "shoot" | "folder" = "shoot") => {
      setOpeningTarget({ title, kind });
      setTimeout(() => {
        router.push(url);
      }, 180);
    },
    [router]
  );

  const showToast = useCallback((msg: string) => {
    setStatusToast(msg);
    setTimeout(() => {
      setStatusToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [projs, flds] = await Promise.all([listProjects(), listFolders()]);
      setProjects(projs);
      setFolders(flds);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  const syncCloudItems = useCallback(
    async (silent = true) => {
      if (!silent) setRefreshing(true);
      try {
        await flushPendingCloudSyncs();
        const res = await refreshSavedCloudItems();
        if (res.updatedProjects > 0 || res.updatedFolders > 0 || !silent) {
          await loadAll();
          if (!silent) {
            showToast(
              res.updatedProjects + res.updatedFolders > 0
                ? "Synced latest team updates."
                : "Everything is up to date."
            );
          }
        }
      } catch {
        // ignore offline errors
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [loadAll, showToast]
  );

  useEffect(() => {
    requestPersistentStorage();
    setProfile(loadFriendProfile());
    loadAll().then(() => syncCloudItems(true));

    const onOnline = () => {
      syncCloudItems(true);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        loadAll();
        syncCloudItems(true);
      }
    };

    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    const unsubProj = subscribeProjectChanges(() => {
      loadAll();
    });
    const unsubFld = subscribeFolderChanges(() => {
      loadAll();
    });

    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      unsubProj();
      unsubFld();
    };
  }, [loadAll, syncCloudItems]);

  const activeFolder = useMemo(
    () =>
      view.kind === "folder"
        ? folders.find((f) => f.id === view.folderId) || null
        : null,
    [view, folders]
  );

  const ownedProjects = useMemo(
    () => projects.filter((p) => p.origin !== "shared"),
    [projects]
  );

  const sharedProjects = useMemo(
    () => projects.filter((p) => p.origin === "shared"),
    [projects]
  );

  const sharedFolders = useMemo(
    () => folders.filter((f) => f.origin === "shared"),
    [folders]
  );

  const folderNamesByProjectCode = useMemo(() => {
    const map = new Map<string, string[]>();
    folders.forEach((f) => {
      f.projectShareCodes.forEach((code) => {
        const key = code.toUpperCase();
        const list = map.get(key) || [];
        list.push(f.name);
        map.set(key, list);
      });
    });
    return map;
  }, [folders]);

  const visibleProjects = useMemo(() => {
    let base: Project[] = projects;
    if (view.kind === "owned") {
      base = ownedProjects;
    } else if (view.kind === "shared") {
      base = sharedProjects;
    } else if (view.kind === "folder" && activeFolder) {
      const codeSet = new Set(
        activeFolder.projectShareCodes.map((c) => c.toUpperCase())
      );
      base = projects.filter((p) => codeSet.has(p.shareCode.toUpperCase()));
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.shareCode.toLowerCase().includes(q) ||
        p.cameraProfile.toLowerCase().includes(q)
    );
  }, [projects, ownedProjects, sharedProjects, view, activeFolder, searchQuery]);

  const handleProfileSave = (next: FriendProfile) => {
    saveFriendProfile(next);
    setProfile(next);
    setShowProfileModal(false);
    showToast(`Saved profile for ${next.name} in this browser.`);
  };

  const handleCreateStarter = async () => {
    const starter = createStarterProject();
    await saveProject(starter);
    if (activeFolder && activeFolder.shareMode !== "view") {
      await toggleProjectInFolder(activeFolder.id, starter.shareCode);
    }
    navigateWithTransition(`/p/${starter.shareCode}`, starter.title, "shoot");
  };

  const openNewShootModal = () => {
    setNewProjectFolderId(activeFolder ? activeFolder.id : "");
    setShowNewModal(true);
  };

  const handleCreateBlank = async (e: React.FormEvent) => {
    e.preventDefault();
    const proj = createBlankProject(newTitle.trim() || "Untitled Shoot");
    if (newCamera.trim()) proj.cameraProfile = newCamera.trim();
    await saveProject(proj);
    if (newProjectFolderId) {
      await toggleProjectInFolder(newProjectFolderId, proj.shareCode);
    }
    setShowNewModal(false);
    setNewTitle("");
    navigateWithTransition(`/p/${proj.shareCode}`, proj.title, "shoot");
  };

  const handleJoinCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = joinCode.trim();
    if (!raw || joining) return;
    setErrorMsg(null);

    // Direct folder link (/f/CODE)
    const folderUrlMatch = raw.match(/\/f\/([A-Za-z0-9]+)/i);
    if (folderUrlMatch) {
      navigateWithTransition(
        `/f/${folderUrlMatch[1].toUpperCase()}`,
        "Shared Folder",
        "folder"
      );
      return;
    }

    // Direct shoot link (/p/CODE)
    const projUrlMatch = raw.match(/\/p\/([A-Za-z0-9]+)/i);
    if (projUrlMatch) {
      navigateWithTransition(
        `/p/${projUrlMatch[1].toUpperCase()}`,
        "Shared Shoot",
        "shoot"
      );
      return;
    }

    // Raw code — auto-detect folder vs shoot
    const clean = raw.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    if (!clean) return;
    setJoining(true);
    try {
      const kind = await resolveShareCodeType(clean);
      if (kind === "folder") {
        navigateWithTransition(`/f/${clean}`, `Folder ${clean}`, "folder");
      } else {
        navigateWithTransition(`/p/${clean}`, `Shoot ${clean}`, "shoot");
      }
    } finally {
      setJoining(false);
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setErrorMsg(null);
      const res = await parseAndImportAnyJson(file);
      if (res.kind === "project") {
        router.push(`/p/${res.project.shareCode}`);
      } else {
        if (res.profile) setProfile(res.profile);
        await loadAll();
        showToast(
          `Restored ${res.importedProjects} shoots & ${res.importedFolders} folders.`
        );
      }
    } catch {
      setErrorMsg(
        "Could not read that JSON file. Choose an exported shoot or workspace backup file."
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleExportWorkspace = async () => {
    await exportWorkspaceBackup(profile);
    showToast("Workspace backup downloaded (profile, folders & shoots).");
  };

  const handleDeleteProject = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const openCreateFolderModal = () => {
    setEditingFolder(null);
    setFolderName("");
    setFolderDesc("");
    setFolderColor("blue");
    setShowFolderModal(true);
  };

  const openEditFolderModal = (fld: ProjectFolder) => {
    setEditingFolder(fld);
    setFolderName(fld.name);
    setFolderDesc(fld.description);
    setFolderColor(fld.color);
    setShowFolderModal(true);
  };

  const handleSaveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = folderName.trim();
    if (!cleanName) return;

    if (editingFolder) {
      const res = await saveFolderWithStatus({
        ...editingFolder,
        name: cleanName,
        description: folderDesc.trim(),
        color: folderColor,
      });
      setFolderSyncError(res.cloudError || null);
      await loadAll();
      showToast(`Updated folder "${res.folder.name}".`);
    } else {
      const res = await createFolder({
        name: cleanName,
        description: folderDesc.trim(),
        color: folderColor,
        ownerName: profile?.name,
      });
      setFolderSyncError(res.cloudError || null);
      await loadAll();
      setView({ kind: "folder", folderId: res.folder.id });
      showToast(`Created folder "${res.folder.name}".`);
    }
    setShowFolderModal(false);
  };

  const handleDeleteFolder = async (fld: ProjectFolder) => {
    if (confirmDeleteFolderId !== fld.id) {
      setConfirmDeleteFolderId(fld.id);
      setTimeout(() => {
        setConfirmDeleteFolderId((prev) => (prev === fld.id ? null : prev));
      }, 2800);
      return;
    }
    setConfirmDeleteFolderId(null);
    await deleteFolderLocal(fld.id);
    setFolders((prev) => prev.filter((f) => f.id !== fld.id));
    if (view.kind === "folder" && view.folderId === fld.id) {
      setView({ kind: "all" });
    }
    showToast(`Removed folder "${fld.name}". Your shoots are still safe.`);
  };

  const handleToggleProjectInFolder = async (
    folderId: string,
    shareCode: string
  ) => {
    const res = await toggleProjectInFolder(folderId, shareCode);
    if (res) {
      setFolderSyncError(res.cloudError || null);
      await loadAll();
    }
  };

  const handleFolderShareModeChange = async (mode: ShareMode) => {
    if (!sharingFolder) return;
    const res = await saveFolderWithStatus({
      ...sharingFolder,
      shareMode: mode,
    });
    setSharingFolder(res.folder);
    setFolderSyncError(res.cloudError || null);
    await loadAll();
  };

  const totalShots = projects.reduce((sum, p) => sum + p.shots.length, 0);
  const filmedShots = projects.reduce(
    (sum, p) => sum + p.shots.filter((s) => s.isFilmed).length,
    0
  );
  const overallPct =
    totalShots > 0 ? Math.round((filmedShots / totalShots) * 100) : 0;

  const currentHeading =
    view.kind === "all"
      ? "All Shoots"
      : view.kind === "owned"
        ? "My Shoots"
        : view.kind === "shared"
          ? "Shared With Me"
          : activeFolder?.name || "Folder";

  const activeNavKey =
    view.kind === "folder" ? `folder:${view.folderId}` : view.kind;

  return (
    <div className="min-h-screen p-3 sm:p-5 lg:p-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={handleImportJson}
      />

      {/* Mobile Top Bar (< lg) */}
      <header className="glass-surface sticky top-3 z-30 mb-4 flex items-center justify-between rounded-full px-3.5 py-2 lg:hidden">
        <div className="flex items-center gap-2.5">
          <AppLogo className="h-8 w-8 rounded-[10px]" />
          <span className="text-[14px] font-semibold tracking-[-0.01em] whitespace-nowrap">
            Plan First
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            aria-label="Crew profile"
            className="flex h-8 items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-2 text-[12px] font-medium text-[var(--text-primary)]"
          >
            {profile ? (
              <>
                <FriendAvatar profile={profile} size="xs" />
                <span className="max-w-[72px] truncate">{profile.name}</span>
              </>
            ) : (
              <span className="px-1">Profile</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            aria-label="Import JSON or workspace backup"
          >
            <Upload className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <CuteThemeIcon theme={theme} />
          </button>
        </div>
      </header>

      {/* Main Responsive App Shell */}
      <div className="mx-auto grid max-w-[1560px] gap-6 lg:grid-cols-[276px_1fr] xl:grid-cols-[276px_1fr_296px]">
        {/* LEFT FROSTED SIDEBAR (Desktop) */}
        <aside className="glass-surface sticky top-6 hidden h-[calc(100vh-3rem)] flex-col overflow-hidden rounded-[28px] p-5 lg:flex">
          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
            {/* Brand Header */}
            <div className="flex items-center gap-3 px-1">
              <AppLogo className="h-10 w-10" />
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold tracking-[-0.01em]">
                  IDK Yet Maybe
                </p>
                <p className="truncate text-[12px] text-[var(--text-secondary)]">
                  We Plan First
                </p>
              </div>
            </div>

            {/* Saved Browser Crew Profile Card */}
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="mt-5 flex w-full items-center gap-3 rounded-[18px] bg-[var(--bg-subtle)] p-2.5 text-left transition-colors hover:bg-[var(--accent-soft)]"
            >
              {profile ? (
                <>
                  <FriendAvatar profile={profile} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                      {profile.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Saved in this browser
                    </p>
                  </div>
                  <Pencil className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
                </>
              ) : (
                <>
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[13px] text-[var(--accent)]">
                    🎬
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                      Set crew name
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Remembers you here
                    </p>
                  </div>
                </>
              )}
            </button>

            {/* Primary Workspace Filters */}
            <nav className="mt-6 space-y-1">
              {(
                [
                  {
                    key: "all",
                    label: "All Shoots",
                    count: projects.length,
                    icon: <FolderOpen className="h-4 w-4" />,
                    target: { kind: "all" } as DashboardView,
                  },
                  {
                    key: "owned",
                    label: "My Shoots",
                    count: ownedProjects.length,
                    icon: <Film className="h-4 w-4" />,
                    target: { kind: "owned" } as DashboardView,
                  },
                  {
                    key: "shared",
                    label: "Shared With Me",
                    count: sharedProjects.length + sharedFolders.length,
                    icon: <Users className="h-4 w-4" />,
                    target: { kind: "shared" } as DashboardView,
                  },
                ] as const
              ).map((item) => {
                const isActive = activeNavKey === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setView(item.target)}
                    className={`relative flex w-full items-center gap-3 rounded-[15px] px-3.5 py-2.5 text-[13px] font-medium transition-colors ${
                      isActive
                        ? "text-white"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="dashboard-nav-pill"
                        transition={SPRING}
                        className="absolute inset-0 rounded-[15px] bg-gradient-to-r from-[#3B82F6] to-[#2563EB] shadow-[0_8px_20px_rgba(37,99,235,0.25)]"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-3 whitespace-nowrap">
                      {item.icon}
                      {item.label}
                    </span>
                    <span
                      className={`relative z-10 ml-auto font-mono text-[11px] tabular-nums ${
                        isActive ? "text-white/90" : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Folders Section */}
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between px-1.5">
                <span className="text-[11px] font-medium tracking-[0.06em] text-[var(--text-secondary)]">
                  Folders
                </span>
                <button
                  type="button"
                  onClick={openCreateFolderModal}
                  aria-label="New folder"
                  className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)] whitespace-nowrap"
                >
                  <Plus className="h-3 w-3" />
                  New
                </button>
              </div>

              {folders.length === 0 ? (
                <button
                  type="button"
                  onClick={openCreateFolderModal}
                  className="flex w-full items-center gap-2.5 rounded-[14px] border border-dashed border-[var(--border-hairline)] px-3 py-2.5 text-[12px] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
                >
                  <FolderPlus className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Group & share shoots
                </button>
              ) : (
                <div className="space-y-1">
                  {folders.map((fld) => {
                    const navKey = `folder:${fld.id}`;
                    const isActive = activeNavKey === navKey;
                    const colorMeta = getFolderColorMeta(fld.color);
                    return (
                      <button
                        key={fld.id}
                        type="button"
                        onClick={() =>
                          setView({ kind: "folder", folderId: fld.id })
                        }
                        className={`relative flex w-full items-center gap-2.5 rounded-[14px] px-3 py-2 text-left text-[13px] font-medium transition-colors ${
                          isActive
                            ? "text-white"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="dashboard-nav-pill"
                            transition={SPRING}
                            className="absolute inset-0 rounded-[14px] bg-gradient-to-r from-[#3B82F6] to-[#2563EB] shadow-[0_8px_20px_rgba(37,99,235,0.22)]"
                          />
                        )}
                        <span
                          className="relative z-10 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: isActive ? "#FFFFFF" : colorMeta.dot,
                          }}
                        />
                        <span className="relative z-10 min-w-0 flex-1 truncate">
                          {fld.name}
                        </span>
                        {fld.origin === "shared" && (
                          <span
                            className={`relative z-10 text-[10px] ${
                              isActive
                                ? "text-white/80"
                                : "text-[var(--text-secondary)]"
                            }`}
                          >
                            Shared
                          </span>
                        )}
                        <span
                          className={`relative z-10 font-mono text-[11px] tabular-nums ${
                            isActive
                              ? "text-white/90"
                              : "text-[var(--text-secondary)]"
                          }`}
                        >
                          {fld.projectShareCodes.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="mt-6 space-y-1 border-t hairline-divider pt-4">
              <button
                type="button"
                onClick={handleCreateStarter}
                className="flex w-full items-center gap-3 rounded-[14px] px-3 py-2 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                Load Starter Shoot
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center gap-3 rounded-[14px] px-3 py-2 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <Upload className="h-3.5 w-3.5" />
                Import Shoot / Backup
              </button>
              <button
                type="button"
                onClick={handleExportWorkspace}
                className="flex w-full items-center gap-3 rounded-[14px] px-3 py-2 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <Download className="h-3.5 w-3.5" />
                Backup Workspace
              </button>
            </div>

            {/* Quick Share Code / Link Jump */}
            <form onSubmit={handleJoinCode} className="mt-5">
              <label className="mb-1.5 block px-1 text-[11px] font-medium text-[var(--text-secondary)]">
                Open Shoot or Folder Link
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Paste code or link..."
                  maxLength={140}
                  disabled={joining}
                  className="w-full rounded-[14px] bg-[var(--bg-subtle)] py-2.5 pl-9 pr-3 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                />
              </div>
            </form>
          </div>

          {/* Sidebar Footer: Cute Buddy + Theme Switch (always pinned in view) */}
          <div className="mt-3 shrink-0 space-y-2.5 border-t hairline-divider pt-3">
            <CuteSlateBuddy progress={overallPct} compact />
            <button
              type="button"
              onClick={toggleTheme}
              className="flex w-full items-center justify-between rounded-[14px] px-3 py-2 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <span>{theme === "dark" ? "Dark Mode" : "Light Mode"}</span>
              <CuteThemeIcon theme={theme} />
            </button>
          </div>
        </aside>

        {/* CENTER WORKSPACE: FOLDERS + SHOOTS GRID */}
        <main className="surface-card min-h-[calc(100vh-3rem)] rounded-[28px] p-5 sm:p-7 lg:p-8">
          {/* Mobile Buddy + Navigation & Folder Chips (< lg) */}
          <div className="mb-5 space-y-3 lg:hidden">
            <CuteSlateBuddy progress={overallPct} compact />
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { key: "all", label: `All (${projects.length})`, target: { kind: "all" } as DashboardView },
                  { key: "owned", label: `Mine (${ownedProjects.length})`, target: { kind: "owned" } as DashboardView },
                  {
                    key: "shared",
                    label: `Shared (${sharedProjects.length + sharedFolders.length})`,
                    target: { kind: "shared" } as DashboardView,
                  },
                ] as const
              ).map((tab) => {
                const active = activeNavKey === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setView(tab.target)}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? "bg-[var(--anchor-bg)] text-[var(--anchor-text)]"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}

              {folders.map((fld) => {
                const active = activeNavKey === `folder:${fld.id}`;
                const colorMeta = getFolderColorMeta(fld.color);
                return (
                  <button
                    key={fld.id}
                    type="button"
                    onClick={() => setView({ kind: "folder", folderId: fld.id })}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? "bg-[var(--anchor-bg)] text-[var(--anchor-text)]"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: colorMeta.dot }}
                    />
                    {fld.name}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={openCreateFolderModal}
                className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-soft)] px-3 py-1.5 text-[12px] font-medium text-[var(--accent)] whitespace-nowrap"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Folder
              </button>
            </div>

            {/* Mobile Open Code / Link Bar */}
            <form onSubmit={handleJoinCode} className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Open shoot or folder link / code..."
                maxLength={140}
                className="w-full rounded-full bg-[var(--bg-subtle)] py-2 pl-9 pr-4 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
              />
            </form>
          </div>

          {/* Header Area */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                <span className="font-medium text-[var(--accent)]">
                  {activeFolder
                    ? activeFolder.origin === "shared"
                      ? "Shared Folder"
                      : "Production Folder"
                    : profile?.name
                      ? `Welcome back, ${profile.name}`
                      : "Pre-Production Hub"}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {visibleProjects.length}{" "}
                  {visibleProjects.length === 1 ? "shoot" : "shoots"}
                </span>
              </div>
              <h1 className="mt-1 truncate text-[26px] font-semibold tracking-[-0.025em] sm:text-[32px]">
                {currentHeading}
              </h1>
              {activeFolder?.description && (
                <p className="mt-1 max-w-xl text-[13.5px] text-[var(--text-secondary)]">
                  {activeFolder.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative hidden sm:block">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter shoots..."
                  className="h-10 w-44 rounded-full bg-[var(--bg-subtle)] pl-9 pr-4 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                />
              </div>

              <button
                type="button"
                onClick={() => syncCloudItems(false)}
                disabled={refreshing}
                title="Refresh saved shared shoots & folders from cloud"
                aria-label="Sync cloud updates"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? "animate-spin text-[var(--accent)]" : ""}`}
                />
              </button>

              {activeFolder && (
                <>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    onClick={() => setSharingFolder(activeFolder)}
                    className="flex h-10 items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-4 text-[13px] font-medium text-[var(--accent)] transition-opacity hover:opacity-85 whitespace-nowrap"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share Folder
                  </motion.button>
                  <button
                    type="button"
                    onClick={() => openEditFolderModal(activeFolder)}
                    aria-label="Edit folder"
                    title="Edit folder details"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFolder(activeFolder)}
                    aria-label="Remove folder"
                    title="Remove folder (keeps shoots)"
                    className={`flex h-10 items-center justify-center rounded-full px-3 text-[12px] font-medium transition-colors ${
                      confirmDeleteFolderId === activeFolder.id
                        ? "bg-red-500 text-white"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-red-500"
                    }`}
                  >
                    {confirmDeleteFolderId === activeFolder.id ? (
                      "Confirm?"
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </>
              )}

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={openNewShootModal}
                className="flex h-10 items-center gap-1.5 rounded-full bg-[var(--anchor-bg)] px-5 text-[13px] font-medium text-[var(--anchor-text)] transition-opacity hover:opacity-90 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                New Shoot
              </motion.button>
            </div>
          </div>

          {/* Subtle Toast / Error Notices */}
          <AnimatePresence>
            {statusToast && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="mt-4 flex items-center justify-between gap-3 rounded-[16px] bg-[var(--accent-soft)] px-4 py-2.5 text-[13px] text-[var(--accent)]"
              >
                <span className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0" />
                  {statusToast}
                </span>
                <button
                  type="button"
                  onClick={() => setStatusToast(null)}
                  aria-label="Dismiss"
                  className="rounded-full p-1 hover:bg-black/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {errorMsg && (
            <div className="mt-4 flex items-center justify-between gap-2 rounded-[16px] border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-[13px] text-red-600 dark:text-red-400">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="rounded-full p-1"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Shared Folders Strip inside "Shared With Me" view */}
          {view.kind === "shared" && sharedFolders.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-3 text-[12px] font-medium text-[var(--text-secondary)]">
                Shared Folders ({sharedFolders.length})
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {sharedFolders.map((fld) => {
                  const colorMeta = getFolderColorMeta(fld.color);
                  return (
                    <motion.div
                      key={fld.id}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() =>
                        navigateWithTransition(
                          `/f/${fld.shareCode}`,
                          fld.name,
                          "folder"
                        )
                      }
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-[20px] bg-[var(--bg-subtle)] p-4 transition-colors hover:bg-[var(--accent-soft)]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
                          style={{
                            backgroundColor: colorMeta.softBg,
                            color: colorMeta.dot,
                          }}
                        >
                          <FolderOpen className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold text-[var(--text-primary)]">
                            {fld.name}
                          </p>
                          <p className="text-[12px] tabular-nums text-[var(--text-secondary)]">
                            {fld.projectShareCodes.length}{" "}
                            {fld.projectShareCodes.length === 1
                              ? "shoot"
                              : "shoots"}
                            {fld.ownerName ? ` · by ${fld.ownerName}` : ""}
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                    </motion.div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Folder Cards Grid */}
          <div className="mt-7">
            {loading ? (
              <div className="grid gap-6 sm:grid-cols-2 2xl:grid-cols-3">
                {[0, 1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-44 animate-pulse rounded-[24px] bg-[var(--bg-subtle)]"
                  />
                ))}
              </div>
            ) : visibleProjects.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-[24px] bg-[var(--bg-subtle)] px-6 py-16 text-center">
                <CuteEmptyClappy
                  variant={
                    view.kind === "shared"
                      ? "shared"
                      : activeFolder
                        ? "folder"
                        : "shoot"
                  }
                />
                <p className="text-[16px] font-semibold">
                  {view.kind === "shared"
                    ? "No shared shoots yet"
                    : activeFolder
                      ? `No shoots in ${activeFolder.name}`
                      : projects.length === 0
                        ? "Plan your first shoot"
                        : "No matching shoots"}
                </p>
                <p className="mt-1.5 max-w-sm text-[13px] text-[var(--text-secondary)]">
                  {view.kind === "shared"
                    ? "Whenever you open a friend's shoot or folder link, it automatically saves right here so you never have to ask for the link again."
                    : activeFolder
                      ? "Create a new shoot inside this folder or click Folder on any existing shoot card to add it here."
                      : "Start from scratch or load the sample short film with a full script, scenes, shot list, and gear checklist."}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  {projects.length === 0 && view.kind !== "shared" && (
                    <button
                      type="button"
                      onClick={handleCreateStarter}
                      className="rounded-full bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-5 py-2.5 text-[13px] font-medium text-white shadow-[0_8px_20px_rgba(37,99,235,0.28)]"
                    >
                      Create Starter Shoot
                    </button>
                  )}
                  {activeFolder && (
                    <button
                      type="button"
                      onClick={openNewShootModal}
                      className="rounded-full bg-[var(--anchor-bg)] px-5 py-2.5 text-[13px] font-medium text-[var(--anchor-text)]"
                    >
                      New Shoot in Folder
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <motion.div
                layout
                className="grid gap-6 sm:grid-cols-2 2xl:grid-cols-3"
              >
                <AnimatePresence mode="popLayout">
                  {visibleProjects.map((proj, idx) => {
                    const filmedCount = proj.shots.filter(
                      (s) => s.isFilmed
                    ).length;
                    const assignedNames =
                      folderNamesByProjectCode.get(
                        proj.shareCode.toUpperCase()
                      ) || [];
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
                        folderNames={activeFolder ? [] : assignedNames}
                        onClick={() =>
                          navigateWithTransition(
                            `/p/${proj.shareCode}`,
                            proj.title,
                            "shoot"
                          )
                        }
                        onAssignFolder={() => setAssigningProject(proj)}
                        onDelete={(e) =>
                          activeFolder
                            ? handleToggleProjectInFolder(
                                activeFolder.id,
                                proj.shareCode
                              )
                            : handleDeleteProject(e, proj.id)
                        }
                        deleteLabel={activeFolder ? "Remove" : "Delete"}
                      />
                    );
                  })}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        </main>

        {/* RIGHT INFO INSPECTOR (Wide Desktop xl:) */}
        <aside className="hidden space-y-5 xl:block">
          <div className="surface-card rounded-[28px] p-6">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em]">
              Studio Overview
            </h2>
            <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
              Saved automatically in this browser
            </p>

            <div className="mt-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[20px] bg-[var(--bg-subtle)] p-4">
                  <span className="text-[11.5px] text-[var(--text-secondary)]">
                    My Shoots
                  </span>
                  <p className="mt-1.5 font-mono text-[24px] font-semibold tabular-nums tracking-[-0.03em]">
                    {ownedProjects.length}
                  </p>
                </div>
                <div className="rounded-[20px] bg-[var(--bg-subtle)] p-4">
                  <span className="text-[11.5px] text-[var(--text-secondary)]">
                    Shared
                  </span>
                  <p className="mt-1.5 font-mono text-[24px] font-semibold tabular-nums tracking-[-0.03em] text-[var(--accent)]">
                    {sharedProjects.length}
                  </p>
                </div>
              </div>

              <div className="rounded-[20px] bg-[var(--bg-subtle)] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-[var(--text-secondary)]">
                    Shots Captured
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />
                </div>
                <p className="mt-2 font-mono text-[24px] font-semibold tabular-nums tracking-[-0.03em]">
                  {filmedShots}
                  <span className="text-[15px] font-normal text-[var(--text-secondary)]">
                    /{totalShots}
                  </span>
                </p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-solid)]">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-[#60A5FA] to-[#2563EB]"
                    initial={{ width: 0 }}
                    animate={{ width: `${overallPct}%` }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>

              {/* Quick Folders Summary */}
              <div className="rounded-[20px] bg-[var(--bg-subtle)] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[var(--text-primary)]">
                    Shareable Folders
                  </span>
                  <button
                    type="button"
                    onClick={openCreateFolderModal}
                    className="text-[11.5px] font-medium text-[var(--accent)] hover:underline"
                  >
                    + New
                  </button>
                </div>
                {folders.length === 0 ? (
                  <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                    Group multiple shoots into a folder and share one link with your whole crew.
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-1.5">
                    {folders.slice(0, 4).map((fld) => {
                      const colorMeta = getFolderColorMeta(fld.color);
                      return (
                        <div
                          key={fld.id}
                          className="flex items-center justify-between gap-2 text-[12px]"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setView({ kind: "folder", folderId: fld.id })
                            }
                            className="flex min-w-0 items-center gap-2 text-left text-[var(--text-primary)] hover:text-[var(--accent)]"
                          >
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: colorMeta.dot }}
                            />
                            <span className="truncate">{fld.name}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSharingFolder(fld)}
                            aria-label={`Share ${fld.name}`}
                            className="shrink-0 rounded-full p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-solid)] hover:text-[var(--accent)]"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-[20px] bg-[var(--bg-subtle)] p-4">
                <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--text-primary)]">
                  <Database className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Free-Tier Storage Ready
                </div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                  Link-only moodboards, tiny WebP storyboards, and lightweight folders keep Supabase storage minimal.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* New Project Frosted Modal */}
      <AnimatePresence>
        {showNewModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setShowNewModal(false)}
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
              <div className="flex items-center gap-3">
                <AppLogo className="h-9 w-9" />
                <div>
                  <h2 className="text-[19px] font-semibold tracking-[-0.02em]">
                    New Shoot
                  </h2>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    Working title, camera profile & optional folder
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateBlank} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Project Title
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., Night Walk Short Film"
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
                {folders.length > 0 && (
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                      Add to Folder (optional)
                    </label>
                    <select
                      value={newProjectFolderId}
                      onChange={(e) => setNewProjectFolderId(e.target.value)}
                      className="w-full rounded-[16px] bg-[var(--bg-subtle)] px-4 py-3 text-[13.5px] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                    >
                      <option value="">No folder</option>
                      {folders
                        .filter((f) => f.shareMode !== "view")
                        .map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
                <div className="flex items-center justify-end gap-2 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowNewModal(false)}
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

      {/* Create / Edit Folder Modal */}
      <AnimatePresence>
        {showFolderModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setShowFolderModal(false)}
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
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[19px] font-semibold tracking-[-0.02em]">
                    {editingFolder ? "Edit Folder" : "New Shareable Folder"}
                  </h2>
                  <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    Group multiple shoots and share them with one link.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFolderModal(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveFolder} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Folder Name
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    maxLength={80}
                    value={folderName}
                    onChange={(e) => setFolderName(e.target.value)}
                    placeholder="e.g., Client Reels, Short Film Season 1..."
                    className="w-full rounded-[16px] bg-[var(--bg-subtle)] px-4 py-3 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Note (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={folderDesc}
                    onChange={(e) => setFolderDesc(e.target.value)}
                    placeholder="Short note for crew or clients..."
                    className="w-full rounded-[16px] bg-[var(--bg-subtle)] px-4 py-3 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Accent Color
                  </label>
                  <div className="flex items-center gap-2.5">
                    {FOLDER_COLOR_OPTIONS.map((opt) => {
                      const selected = folderColor === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={opt.label}
                          onClick={() => setFolderColor(opt.id)}
                          className={`flex h-8 w-8 items-center justify-center rounded-full transition-transform ${
                            selected ? "scale-110 ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-transparent" : "hover:scale-105"
                          }`}
                          style={{ backgroundColor: opt.dot }}
                        >
                          {selected && <Check className="h-4 w-4 text-white" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowFolderModal(false)}
                    className="rounded-full px-4 py-2.5 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-full bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-5 py-2.5 text-[13px] font-medium text-white shadow-[0_8px_20px_rgba(37,99,235,0.28)]"
                  >
                    {editingFolder ? "Save Folder" : "Create Folder"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Assign Shoot to Folders Modal */}
      <AnimatePresence>
        {assigningProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setAssigningProject(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={SPRING}
              onClick={(e) => e.stopPropagation()}
              className="glass-modal w-full max-w-sm rounded-[28px] p-6"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-[17px] font-semibold tracking-[-0.015em]">
                    Organize into Folders
                  </h2>
                  <p className="mt-0.5 truncate text-[12.5px] text-[var(--text-secondary)]">
                    {assigningProject.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAssigningProject(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-2">
                {folders.length === 0 ? (
                  <p className="rounded-[16px] bg-[var(--bg-subtle)] p-4 text-center text-[13px] text-[var(--text-secondary)]">
                    Create your first folder to group and share shoots together.
                  </p>
                ) : (
                  folders.map((fld) => {
                    const included = fld.projectShareCodes.includes(
                      assigningProject.shareCode.toUpperCase()
                    );
                    const colorMeta = getFolderColorMeta(fld.color);
                    const disabled = fld.shareMode === "view";
                    return (
                      <button
                        key={fld.id}
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          handleToggleProjectInFolder(
                            fld.id,
                            assigningProject.shareCode
                          )
                        }
                        className={`flex w-full items-center justify-between gap-3 rounded-[16px] px-3.5 py-2.5 text-left transition-colors ${
                          included
                            ? "bg-[var(--accent-soft)] ring-1 ring-[var(--accent-border)]"
                            : "bg-[var(--bg-subtle)] hover:bg-[var(--bg-surface-solid)]"
                        } ${disabled ? "opacity-50" : ""}`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: colorMeta.dot }}
                          />
                          <span className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
                            {fld.name}
                          </span>
                        </div>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            included
                              ? "border-transparent bg-[var(--accent)] text-white"
                              : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                          }`}
                        >
                          {included && <Check className="h-3.5 w-3.5" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t hairline-divider pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setAssigningProject(null);
                    openCreateFolderModal();
                  }}
                  className="flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--accent)] hover:underline"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  New Folder
                </button>
                <button
                  type="button"
                  onClick={() => setAssigningProject(null)}
                  className="rounded-full bg-[var(--anchor-bg)] px-4 py-1.5 text-[12.5px] font-medium text-[var(--anchor-text)]"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share Folder Modal */}
      <AnimatePresence>
        {sharingFolder && (
          <FolderShareModal
            folder={sharingFolder}
            projectCount={sharingFolder.projectShareCodes.length}
            syncError={folderSyncError}
            onChangeMode={handleFolderShareModeChange}
            onOpenFolderPage={() => {
              const code = sharingFolder.shareCode;
              const name = sharingFolder.name;
              setSharingFolder(null);
              navigateWithTransition(`/f/${code}`, name, "folder");
            }}
            onClose={() => setSharingFolder(null)}
          />
        )}
      </AnimatePresence>

      {/* Saved Browser Crew Profile Modal */}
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
        {openingTarget && (
          <CuteTransitionLoader
            overlay
            title={openingTarget.title}
            kind={openingTarget.kind}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

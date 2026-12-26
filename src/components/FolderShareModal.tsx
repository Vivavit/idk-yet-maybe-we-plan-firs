"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  X,
  Copy,
  Check,
  Globe,
  Eye,
  Lock,
  Cloud,
  CloudOff,
  FolderOpen,
  ExternalLink,
} from "lucide-react";
import { ProjectFolder, ShareMode } from "@/lib/types";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getFolderColorMeta } from "@/lib/folderColors";

const SPRING = { type: "spring" as const, stiffness: 400, damping: 32 };

interface Props {
  folder: ProjectFolder;
  projectCount: number;
  syncError?: string | null;
  onChangeMode: (mode: ShareMode) => void;
  onOpenFolderPage?: () => void;
  onClose: () => void;
}

export function FolderShareModal({
  folder,
  projectCount,
  syncError,
  onChangeMode,
  onOpenFolderPage,
  onClose,
}: Props) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const shareUrl = origin
    ? `${origin}/f/${folder.shareCode}`
    : `/f/${folder.shareCode}`;

  const colorMeta = getFolderColorMeta(folder.color);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(folder.shareCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={SPRING}
        onClick={(e) => e.stopPropagation()}
        className="glass-modal max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[28px] p-6 sm:p-7"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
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
              <h2 className="truncate text-[19px] font-semibold tracking-[-0.02em]">
                Share Folder
              </h2>
              <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                {folder.name} ·{" "}
                <span className="tabular-nums">
                  {projectCount} {projectCount === 1 ? "shoot" : "shoots"}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close folder share modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cloud Sync Status */}
        <div className="mt-4 flex items-start gap-2.5 rounded-[16px] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[12px] text-[var(--text-secondary)]">
          {isSupabaseConfigured ? (
            <>
              <Cloud className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
              <span>
                {syncError
                  ? syncError
                  : "Anyone with this link sees every shoot in this folder and it auto-saves to their Dashboard."}
              </span>
            </>
          ) : (
            <>
              <CloudOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Offline local mode. Add Supabase environment variables to share folders online.
              </span>
            </>
          )}
        </div>

        {/* Folder Link Copy */}
        <div className="mt-5">
          <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
            Folder Share Link
          </label>
          <div className="flex items-center gap-2 rounded-full bg-[var(--bg-subtle)] p-1.5 pl-4">
            <span className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-[var(--text-primary)]">
              {shareUrl}
            </span>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={handleCopyLink}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[var(--anchor-bg)] px-3.5 text-[12px] font-medium text-[var(--anchor-text)] transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Link
                </>
              )}
            </motion.button>
          </div>
        </div>

        {/* Folder Code Row */}
        <div className="mt-3 flex items-center justify-between rounded-[16px] bg-[var(--bg-subtle)] px-4 py-2.5">
          <div>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Folder Code
            </span>
            <p className="font-mono text-[13px] font-semibold tracking-wider text-[var(--text-primary)]">
              {folder.shareCode}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyCode}
              className="rounded-full bg-[var(--bg-surface-solid)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] transition-opacity hover:opacity-85 whitespace-nowrap"
            >
              {copiedCode ? "Copied!" : "Copy Code"}
            </button>
            {onOpenFolderPage && (
              <button
                type="button"
                onClick={onOpenFolderPage}
                title="Open shared folder page"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-surface-solid)] text-[var(--text-secondary)] hover:text-[var(--accent)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Folder Access Mode */}
        <div className="mt-5">
          <label className="mb-2 block text-[12px] font-medium text-[var(--text-secondary)]">
            Folder Access
          </label>
          <div className="space-y-2">
            {(
              [
                {
                  mode: "edit" as ShareMode,
                  title: "Anyone with link can add & organize",
                  desc: "Crew can open shoots and add new shoots into this folder",
                  icon: <Globe className="h-4 w-4" />,
                },
                {
                  mode: "view" as ShareMode,
                  title: "View-only folder",
                  desc: "Teammates can view and open all shoots inside without modifying the folder",
                  icon: <Eye className="h-4 w-4" />,
                },
                {
                  mode: "private" as ShareMode,
                  title: "Private folder",
                  desc: "Only visible in your browser; hidden from folder links",
                  icon: <Lock className="h-4 w-4" />,
                },
              ] as const
            ).map((opt) => {
              const active = folder.shareMode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => onChangeMode(opt.mode)}
                  className={`flex w-full items-start gap-3 rounded-[18px] p-3 text-left transition-colors ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--text-primary)] ring-1 ring-[var(--accent-border)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span
                    className={`mt-0.5 ${
                      active
                        ? "text-[var(--accent)]"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {opt.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-[var(--text-primary)]">
                      {opt.title}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                      {opt.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

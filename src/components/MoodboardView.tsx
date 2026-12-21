"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus,
  Image as ImageIcon,
  Link2,
  ExternalLink,
  Trash2,
  X,
  Database,
  Play,
  Palette,
  Copy,
  Check,
} from "lucide-react";
import { ColorSwatch, Project, ReferenceItem } from "@/lib/types";
import { generateId } from "@/lib/db";

const SPRING = { type: "spring" as const, stiffness: 380, damping: 32 };

const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const VIMEO_ID_RE = /^\d{5,15}$/;

const PALETTE_PRESETS: { label: string; swatches: { name: string; hex: string }[] }[] = [
  {
    label: "Golden Hour",
    swatches: [
      { name: "Sun Amber", hex: "#E5A95D" },
      { name: "Warm Linen", hex: "#F2E6D8" },
      { name: "Terracotta", hex: "#A8563A" },
      { name: "Olive Dusk", hex: "#4D5744" },
      { name: "Deep Espresso", hex: "#211A16" },
    ],
  },
  {
    label: "Overcast Slate",
    swatches: [
      { name: "Mist Sky", hex: "#CFD9E3" },
      { name: "Concrete", hex: "#8B97A4" },
      { name: "Steel Blue", hex: "#49637A" },
      { name: "Wet Asphalt", hex: "#232B35" },
      { name: "Charcoal", hex: "#12161C" },
    ],
  },
  {
    label: "Tungsten Night",
    swatches: [
      { name: "Sodium Glow", hex: "#F4A236" },
      { name: "Cool Cyan", hex: "#3898B8" },
      { name: "Midnight", hex: "#131D2E" },
      { name: "Brick Shadow", hex: "#5C2A2A" },
      { name: "Obsidian", hex: "#0A0C10" },
    ],
  },
];

function isSafeHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function extractYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    let id = "";
    if (u.hostname.includes("youtu.be")) {
      id = u.pathname.replace(/^\//, "").split("/")[0] || "";
    } else if (u.hostname.includes("youtube.com")) {
      if (u.pathname.startsWith("/shorts/")) {
        id = u.pathname.split("/")[2] || "";
      } else if (u.pathname.startsWith("/embed/")) {
        id = u.pathname.split("/")[2] || "";
      } else {
        id = u.searchParams.get("v") || "";
      }
    }
    return YT_ID_RE.test(id) ? id : null;
  } catch {
    return null;
  }
}

function extractVimeoId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname.includes("vimeo.com")) return null;
    const segments = u.pathname.split("/").filter(Boolean);
    for (let i = segments.length - 1; i >= 0; i--) {
      if (VIMEO_ID_RE.test(segments[i])) {
        return segments[i];
      }
    }
    return null;
  } catch {
    return null;
  }
}

function getSafeVideoEmbedUrl(url: string): string | null {
  const ytId = extractYouTubeId(url);
  if (ytId) {
    return `https://www.youtube-nocookie.com/embed/${ytId}?rel=0`;
  }
  const vimeoId = extractVimeoId(url);
  if (vimeoId) {
    return `https://player.vimeo.com/video/${vimeoId}`;
  }
  return null;
}

function extractYouTubeThumb(url: string): string | null {
  const id = extractYouTubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

function looksLikeDirectImage(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const p = u.pathname.toLowerCase();
    return (
      /\.(jpg|jpeg|png|webp|gif|avif|svg)$/.test(p) ||
      u.hostname.includes("images.unsplash.com") ||
      u.hostname.includes("i.pinimg.com") ||
      u.hostname.includes("i.imgur.com") ||
      u.hostname.includes("images.pexels.com")
    );
  } catch {
    return false;
  }
}

function getPlatformLabel(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.includes("youtube") || host.includes("youtu.be")) return "YouTube";
    if (host.includes("tiktok")) return "TikTok";
    if (host.includes("pinterest") || host.includes("pinimg")) return "Pinterest";
    if (host.includes("vimeo")) return "Vimeo";
    if (host.includes("unsplash")) return "Unsplash";
    if (host.includes("instagram")) return "Instagram";
    return host;
  } catch {
    return "Link";
  }
}

interface Props {
  project: Project;
  readOnly: boolean;
  onChange: (updated: Project) => void;
}

export function MoodboardView({ project, readOnly, onChange }: Props) {
  const [sceneFilter, setSceneFilter] = useState<string>("all");
  const [lightboxItem, setLightboxItem] = useState<ReferenceItem | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Reference add form
  const [urlInput, setUrlInput] = useState("");
  const [caption, setCaption] = useState("");
  const [vibeTag, setVibeTag] = useState("Framing");
  const [sceneId, setSceneId] = useState<string>("");

  // Color Palette controls
  const [newHex, setNewHex] = useState("#2563EB");
  const [newColorName, setNewColorName] = useState("");
  const [copiedSwatchId, setCopiedSwatchId] = useState<string | null>(null);

  const palette = project.colorPalette || [];

  const filtered = project.references.filter((item) => {
    if (sceneFilter === "all") return true;
    if (sceneFilter === "general") return !item.sceneId;
    return item.sceneId === sceneFilter;
  });

  const handleAddSwatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const cleanHex = /^#[0-9A-Fa-f]{6}$/.test(newHex) ? newHex.toUpperCase() : "#2563EB";
    const swatch: ColorSwatch = {
      id: generateId("clr"),
      name: newColorName.trim() || cleanHex,
      hex: cleanHex,
    };
    onChange({
      ...project,
      colorPalette: [...palette, swatch],
    });
    setNewColorName("");
  };

  const applyPresetPalette = (swatches: { name: string; hex: string }[]) => {
    if (readOnly) return;
    onChange({
      ...project,
      colorPalette: swatches.map((sw) => ({
        id: generateId("clr"),
        name: sw.name,
        hex: sw.hex,
      })),
    });
  };

  const removeSwatch = (id: string) => {
    if (readOnly) return;
    onChange({
      ...project,
      colorPalette: palette.filter((c) => c.id !== id),
    });
  };

  const copyHex = async (swatch: ColorSwatch) => {
    try {
      await navigator.clipboard.writeText(swatch.hex);
      setCopiedSwatchId(swatch.id);
      setTimeout(() => setCopiedSwatchId(null), 1400);
    } catch {
      // ignore
    }
  };

  const handleAddLinkItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const rawUrl = urlInput.trim();
    if (!rawUrl || !isSafeHttpUrl(rawUrl)) return;

    const ytThumb = extractYouTubeThumb(rawUrl);
    const isDirectImg = looksLikeDirectImage(rawUrl);

    const item: ReferenceItem = {
      id: generateId("ref"),
      sceneId:
        sceneId ||
        (sceneFilter !== "all" && sceneFilter !== "general"
          ? sceneFilter
          : null),
      imageUrl: ytThumb || (isDirectImg ? rawUrl : ""),
      sourceUrl: rawUrl,
      caption: caption.trim() || `${getPlatformLabel(rawUrl)} reference`,
      vibeTag: vibeTag.trim() || "Reference",
      createdAt: new Date().toISOString(),
    };

    onChange({
      ...project,
      references: [item, ...project.references],
    });
    setUrlInput("");
    setCaption("");
  };

  const deleteItem = (id: string) => {
    if (readOnly) return;
    onChange({
      ...project,
      references: project.references.filter((r) => r.id !== id),
    });
    if (lightboxItem?.id === id) setLightboxItem(null);
  };

  const previewUrl =
    extractYouTubeThumb(urlInput.trim()) ||
    (looksLikeDirectImage(urlInput.trim()) ? urlInput.trim() : null);

  return (
    <div className="space-y-6">
      {/* Film Look Color Palette Strip */}
      <section className="surface-card rounded-[26px] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-[15px] font-semibold tracking-[-0.01em]">
              Color Palette & Look
            </h2>
            {project.targetLut && (
              <span className="text-[12px] text-[var(--text-secondary)]">
                · {project.targetLut}
              </span>
            )}
          </div>

          {!readOnly && (
            <div className="flex flex-wrap items-center gap-1.5">
              {PALETTE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPresetPalette(preset.swatches)}
                  className="rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Swatches Strip */}
        <div className="mt-4 flex flex-wrap items-stretch gap-3">
          {palette.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)]">
              Pick a preset above or add swatches to lock in your lighting & color grade direction.
            </p>
          ) : (
            palette.map((sw) => (
              <div
                key={sw.id}
                className="group relative flex min-w-[126px] flex-1 max-w-[190px] flex-col overflow-hidden rounded-[18px] bg-[var(--bg-subtle)]"
              >
                <button
                  type="button"
                  onClick={() => copyHex(sw)}
                  title="Click to copy hex"
                  className="h-14 w-full transition-transform active:scale-[0.98]"
                  style={{ backgroundColor: sw.hex }}
                />
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium text-[var(--text-primary)]">
                      {sw.name}
                    </p>
                    <p className="font-mono text-[11px] uppercase tabular-nums text-[var(--text-secondary)]">
                      {copiedSwatchId === sw.id ? "Copied" : sw.hex}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyHex(sw)}
                    aria-label={`Copy ${sw.hex}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  >
                    {copiedSwatchId === sw.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => removeSwatch(sw.id)}
                    aria-label={`Remove ${sw.name}`}
                    className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {/* Add Custom Swatch */}
        {!readOnly && (
          <form
            onSubmit={handleAddSwatch}
            className="mt-4 flex flex-wrap items-center gap-2.5 border-t hairline-divider pt-4"
          >
            <label className="flex cursor-pointer items-center gap-2 rounded-full bg-[var(--bg-subtle)] px-3 py-1.5">
              <input
                type="color"
                value={newHex}
                onChange={(e) => setNewHex(e.target.value)}
                className="h-5 w-5 cursor-pointer rounded-full border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[12px] uppercase tabular-nums text-[var(--text-primary)]">
                {newHex}
              </span>
            </label>
            <input
              type="text"
              value={newColorName}
              onChange={(e) => setNewColorName(e.target.value)}
              placeholder="Swatch name (e.g., Neon Cyan, Key Light)..."
              className="min-w-[200px] flex-1 rounded-full bg-[var(--bg-subtle)] px-4 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
            />
            <button
              type="submit"
              className="flex h-9 items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-4 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Swatch
            </button>
          </form>
        )}
      </section>

      {/* Quick Link-First Input Bar */}
      {!readOnly && (
        <form
          onSubmit={handleAddLinkItem}
          className="surface-card rounded-[26px] p-5 sm:p-6"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em]">
              Add Online Reference
            </h2>
            <span className="flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
              <Database className="h-3.5 w-3.5 text-[var(--accent)]" />
              Link-only · YouTube & Vimeo play directly in lightbox
            </span>
          </div>

          <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr_140px_160px_auto]">
            <input
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Paste image URL, YouTube, Vimeo, Pinterest, or TikTok link..."
              className="w-full rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
            />
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Note / lighting vibe (optional)"
              className="w-full rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
            />
            <input
              type="text"
              value={vibeTag}
              onChange={(e) => setVibeTag(e.target.value)}
              placeholder="Tag"
              className="w-full rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
            />
            <select
              value={sceneId}
              onChange={(e) => setSceneId(e.target.value)}
              className="w-full rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-[13px] text-[var(--text-primary)] focus:outline-none"
            >
              <option value="">All / General</option>
              {project.scenes.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.title}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="flex h-10 items-center justify-center gap-1.5 rounded-full bg-[var(--anchor-bg)] px-5 text-[13px] font-medium text-[var(--anchor-text)] transition-opacity hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>

          {previewUrl && (
            <div className="mt-3 flex items-center gap-3 rounded-[16px] bg-[var(--bg-subtle)] p-2.5">
              <img
                src={previewUrl}
                alt="Live preview"
                referrerPolicy="no-referrer"
                className="h-12 w-20 rounded-[10px] object-cover"
              />
              <div className="text-[12px] text-[var(--text-secondary)]">
                <span className="font-medium text-[var(--text-primary)]">
                  {getSafeVideoEmbedUrl(urlInput.trim())
                    ? "Playable video embed ready"
                    : "Live preview detected"}
                </span>{" "}
                · Loads directly from source URL when online.
              </div>
            </div>
          )}
        </form>
      )}

      {/* Scene Filter Controls */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSceneFilter("all")}
          className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
            sceneFilter === "all"
              ? "bg-[var(--accent-soft)] text-[var(--accent)]"
              : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          All ({project.references.length})
        </button>
        <button
          type="button"
          onClick={() => setSceneFilter("general")}
          className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
            sceneFilter === "general"
              ? "bg-[var(--accent-soft)] text-[var(--accent)]"
              : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          General
        </button>
        {project.scenes.map((sc, idx) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => setSceneFilter(sc.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
              sceneFilter === sc.id
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {String(idx + 1).padStart(2, "0")} · {sc.title}
          </button>
        ))}
      </div>

      {/* Responsive Wide Gallery */}
      <section className="surface-card rounded-[28px] p-5 sm:p-7">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[22px] bg-[var(--bg-subtle)] px-6 py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-surface-solid)] text-[var(--accent)]">
              <ImageIcon className="h-5 w-5" />
            </div>
            <p className="text-[15px] font-medium">
              Paste any image or video link above
            </p>
            <p className="mt-1 max-w-sm text-[13px] text-[var(--text-secondary)]">
              YouTube and Vimeo references play directly inside the lightbox, while image links load without bloating storage.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((item, idx) => {
              const thumb =
                item.imageUrl ||
                (item.sourceUrl ? extractYouTubeThumb(item.sourceUrl) : null);
              const isVideoEmbed = Boolean(
                item.sourceUrl && getSafeVideoEmbedUrl(item.sourceUrl)
              );
              const linkedScene = project.scenes.find(
                (s) => s.id === item.sceneId
              );
              const imgFailed = failedImages[item.id];
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 14, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ ...SPRING, delay: Math.min(idx * 0.04, 0.25) }}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => setLightboxItem(item)}
                  className="group cursor-pointer overflow-hidden rounded-[22px] bg-[var(--bg-subtle)] shadow-sm transition-shadow hover:shadow-[var(--shadow-soft)]"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-black/5">
                    {thumb && !imgFailed ? (
                      <img
                        src={thumb}
                        alt={item.caption}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [item.id]: true,
                          }))
                        }
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[var(--text-secondary)]">
                        {isVideoEmbed ? (
                          <Play className="h-6 w-6 text-[var(--accent)]" />
                        ) : (
                          <Link2 className="h-5 w-5 text-[var(--accent)]" />
                        )}
                        <span className="text-[11px] font-medium">
                          {item.sourceUrl
                            ? getPlatformLabel(item.sourceUrl)
                            : "Reference"}
                        </span>
                      </div>
                    )}

                    {/* Center Play Affordance for Embeddable Videos */}
                    {isVideoEmbed && thumb && !imgFailed && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors group-hover:bg-black/35">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-md transition-transform group-hover:scale-105">
                          <Play className="ml-0.5 h-5 w-5" />
                        </span>
                      </div>
                    )}

                    {item.sourceUrl && (
                      <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/60 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-md">
                        {getPlatformLabel(item.sourceUrl)}
                      </span>
                    )}

                    {!readOnly && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteItem(item.id);
                        }}
                        aria-label="Delete reference"
                        className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                      <span className="font-medium text-[var(--accent)]">
                        {item.vibeTag}
                      </span>
                      {linkedScene && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{linkedScene.title}</span>
                        </>
                      )}
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[14px] font-medium leading-snug text-[var(--text-primary)]">
                      {item.caption}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* Frosted Lightbox with Safe Playable Video Embed */}
      <AnimatePresence>
        {lightboxItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxItem(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={SPRING}
              onClick={(e) => e.stopPropagation()}
              className="glass-modal w-full max-w-4xl overflow-hidden rounded-[28px]"
            >
              {(() => {
                const embedUrl = lightboxItem.sourceUrl
                  ? getSafeVideoEmbedUrl(lightboxItem.sourceUrl)
                  : null;
                if (embedUrl) {
                  return (
                    <div className="aspect-video w-full bg-black">
                      <iframe
                        src={embedUrl}
                        title={lightboxItem.caption}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                        className="h-full w-full border-0"
                      />
                    </div>
                  );
                }

                const thumb =
                  lightboxItem.imageUrl ||
                  (lightboxItem.sourceUrl
                    ? extractYouTubeThumb(lightboxItem.sourceUrl)
                    : null);
                return thumb && !failedImages[lightboxItem.id] ? (
                  <div className="max-h-[68vh] w-full overflow-hidden bg-black">
                    <img
                      src={thumb}
                      alt={lightboxItem.caption}
                      referrerPolicy="no-referrer"
                      className="mx-auto max-h-[68vh] w-auto object-contain"
                    />
                  </div>
                ) : null;
              })()}
              <div className="flex items-center justify-between gap-4 p-5">
                <div className="min-w-0">
                  <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent)]">
                    {lightboxItem.vibeTag}
                  </span>
                  <p className="mt-0.5 text-[15px] font-medium">
                    {lightboxItem.caption}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {lightboxItem.sourceUrl &&
                    isSafeHttpUrl(lightboxItem.sourceUrl) && (
                      <a
                        href={lightboxItem.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-9 items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-4 text-[13px] font-medium text-[var(--accent)]"
                      >
                        Open Original
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  <button
                    type="button"
                    onClick={() => setLightboxItem(null)}
                    aria-label="Close lightbox"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

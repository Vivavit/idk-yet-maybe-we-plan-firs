"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Printer, X, Check } from "lucide-react";
import { Project } from "@/lib/types";

const SPRING = { type: "spring" as const, stiffness: 380, damping: 32 };

interface PacketSections {
  callSheet: boolean;
  shotList: boolean;
  storyboards: boolean;
  script: boolean;
}

interface Props {
  project: Project;
  onClose: () => void;
}

function PacketDocument({
  project,
  sections,
}: {
  project: Project;
  sections: PacketSections;
}) {
  const schedule = project.prepItems.filter((i) => i.category === "schedule");
  const crew = project.prepItems.filter((i) => i.category === "crew");
  const locations = project.prepItems.filter((i) => i.category === "location");
  const gear = project.prepItems.filter((i) => i.category === "gear");
  const palette = project.colorPalette || [];
  const budgetItems = project.budgetItems || [];
  const totalActual = budgetItems.reduce((s, b) => s + (Number(b.actual) || 0), 0);
  const totalEst = budgetItems.reduce((s, b) => s + (Number(b.estimated) || 0), 0);
  const totalDuration = project.shots.reduce(
    (s, sh) => s + (Number(sh.durationSec) || 0),
    0
  );

  const storyboardShots = project.shots.filter((sh) => sh.storyboardUrl);

  return (
    <div className="bg-white p-6 text-slate-900 sm:p-10">
      {/* Header Banner */}
      <header className="border-b-2 border-slate-900 pb-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Production Packet · Share Code {project.shareCode}
            </p>
            <h1 className="mt-1 text-[26px] font-bold tracking-[-0.02em] text-slate-900">
              {project.title}
            </h1>
            {project.logline && (
              <p className="mt-1 max-w-2xl text-[13px] text-slate-600">
                {project.logline}
              </p>
            )}
          </div>
          <div className="text-right font-mono text-[12px] tabular-nums text-slate-700">
            <p>
              <strong>Shoot Date:</strong> {project.shootDate || "TBD"}
            </p>
            <p>
              <strong>Camera:</strong> {project.cameraProfile || "—"}
            </p>
            <p>
              <strong>Scenes / Shots:</strong> {project.scenes.length} scenes ·{" "}
              {project.shots.length} shots (~{totalDuration}s)
            </p>
          </div>
        </div>

        {palette.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-3">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Color Look
            </span>
            {palette.map((sw) => (
              <span
                key={sw.id}
                className="inline-flex items-center gap-1.5 text-[11px] text-slate-700"
              >
                <span
                  className="inline-block h-3.5 w-3.5 rounded-sm border border-slate-300"
                  style={{ backgroundColor: sw.hex }}
                />
                <span>{sw.name}</span>
                <span className="font-mono text-[10px] text-slate-500">
                  {sw.hex}
                </span>
              </span>
            ))}
          </div>
        )}
      </header>

      {/* SECTION 1: CALL SHEET & SHOOT PREP */}
      {sections.callSheet && (
        <section className="mt-6 space-y-5">
          <h2 className="border-b border-slate-300 pb-1.5 text-[14px] font-bold uppercase tracking-[0.1em] text-slate-900">
            Call Sheet & Production Prep
          </h2>

          {/* Structured Call Sheet Logistics Box */}
          {project.callSheet &&
            (project.callSheet.generalCallTime ||
              project.callSheet.shootAddress ||
              project.callSheet.weatherForecast ||
              project.callSheet.parkingNotes ||
              project.callSheet.nearestHospital ||
              project.callSheet.safetyNotes) && (
              <div className="print-avoid-break grid gap-3 rounded-lg border border-slate-300 bg-slate-50 p-3.5 text-[11.5px] sm:grid-cols-3">
                {project.callSheet.generalCallTime && (
                  <div>
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                      General Crew Call
                    </p>
                    <p className="mt-0.5 font-mono text-[14px] font-bold tabular-nums text-slate-900">
                      {project.callSheet.generalCallTime}
                    </p>
                  </div>
                )}
                {project.callSheet.shootAddress && (
                  <div className="sm:col-span-2">
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                      Shoot Address & Basecamp
                    </p>
                    <p className="mt-0.5 font-medium text-slate-900">
                      {project.callSheet.shootAddress}
                    </p>
                  </div>
                )}
                {project.callSheet.weatherForecast && (
                  <div>
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                      Weather / Sun
                    </p>
                    <p className="mt-0.5 text-slate-800">
                      {project.callSheet.weatherForecast}
                    </p>
                  </div>
                )}
                {project.callSheet.parkingNotes && (
                  <div>
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                      Parking & Load-In
                    </p>
                    <p className="mt-0.5 text-slate-800">
                      {project.callSheet.parkingNotes}
                    </p>
                  </div>
                )}
                {project.callSheet.nearestHospital && (
                  <div>
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                      Nearest Hospital
                    </p>
                    <p className="mt-0.5 text-slate-800">
                      {project.callSheet.nearestHospital}
                    </p>
                  </div>
                )}
                {project.callSheet.safetyNotes && (
                  <div className="sm:col-span-3 border-t border-slate-200 pt-2">
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                      Safety & Set Notes
                    </p>
                    <p className="mt-0.5 text-slate-800">
                      {project.callSheet.safetyNotes}
                    </p>
                  </div>
                )}
              </div>
            )}

          {/* Cast & Crew Call Roster Table */}
          {project.callSheet && project.callSheet.roster.length > 0 && (
            <div className="print-avoid-break">
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                Cast & Crew Call Roster
              </h3>
              <table className="w-full border-collapse text-[11.5px]">
                <thead>
                  <tr className="border-b border-slate-300 text-left text-[10px] uppercase tracking-wider text-slate-500">
                    <th className="py-1.5 font-semibold">Name</th>
                    <th className="py-1.5 font-semibold">Role</th>
                    <th className="py-1.5 font-semibold">Dept</th>
                    <th className="py-1.5 font-semibold">Call Time</th>
                    <th className="py-1.5 text-right font-semibold">Contact</th>
                  </tr>
                </thead>
                <tbody>
                  {project.callSheet.roster.map((m) => (
                    <tr key={m.id} className="border-b border-slate-200">
                      <td className="py-1.5 font-semibold text-slate-900">
                        {m.name}
                      </td>
                      <td className="py-1.5 text-slate-700">{m.role}</td>
                      <td className="py-1.5 text-slate-600">{m.department}</td>
                      <td className="py-1.5 font-mono font-semibold tabular-nums text-slate-900">
                        {m.callTime || "—"}
                      </td>
                      <td className="py-1.5 text-right font-mono tabular-nums text-slate-600">
                        {m.phone || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid gap-6 sm:grid-cols-2">
            {/* Call Sheet Schedule */}
            <div className="print-avoid-break">
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                Schedule & Call Times
              </h3>
              {schedule.length === 0 ? (
                <p className="text-[12px] text-slate-500">No schedule items.</p>
              ) : (
                <table className="w-full border-collapse text-[12px]">
                  <tbody>
                    {schedule.map((item) => (
                      <tr key={item.id} className="border-b border-slate-200">
                        <td className="w-16 py-1.5 pr-2 font-mono font-semibold tabular-nums text-slate-900">
                          {item.timeSlot || "—"}
                        </td>
                        <td className="py-1.5">
                          <span className="font-medium text-slate-900">
                            {item.title}
                          </span>
                          {item.detail && (
                            <span className="block text-[11px] text-slate-500">
                              {item.detail}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Crew & Locations */}
            <div className="space-y-4">
              <div className="print-avoid-break">
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  Crew & Roles
                </h3>
                {crew.length === 0 ? (
                  <p className="text-[12px] text-slate-500">No crew listed.</p>
                ) : (
                  <ul className="space-y-1 text-[12px]">
                    {crew.map((c) => (
                      <li key={c.id}>
                        <strong className="text-slate-900">{c.title}</strong>
                        {c.detail && (
                          <span className="text-slate-600"> — {c.detail}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="print-avoid-break">
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  Locations & Notes
                </h3>
                {locations.length === 0 ? (
                  <p className="text-[12px] text-slate-500">
                    No locations listed.
                  </p>
                ) : (
                  <ul className="space-y-1 text-[12px]">
                    {locations.map((loc) => (
                      <li key={loc.id}>
                        <strong className="text-slate-900">{loc.title}</strong>
                        {loc.detail && (
                          <span className="text-slate-600">
                            {" "}
                            — {loc.detail}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Gear Checklist */}
          {gear.length > 0 && (
            <div className="print-avoid-break">
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                Gear Checklist
              </h3>
              <div className="grid gap-x-6 gap-y-1.5 text-[12px] sm:grid-cols-2">
                {gear.map((g) => (
                  <div key={g.id} className="flex items-start gap-2">
                    <span className="mt-0.5 inline-block h-3.5 w-3.5 shrink-0 border border-slate-500 text-center font-mono text-[10px] leading-3">
                      {g.isDone ? "✓" : ""}
                    </span>
                    <div>
                      <span className="font-medium text-slate-900">
                        {g.title}
                      </span>
                      {g.detail && (
                        <span className="block text-[11px] text-slate-500">
                          {g.detail}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Budget Summary */}
          {budgetItems.length > 0 && (
            <div className="print-avoid-break">
              <div className="mb-2 flex items-baseline justify-between">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  Budget Summary
                </h3>
                <span className="font-mono text-[11px] tabular-nums text-slate-700">
                  Est ${totalEst.toLocaleString()} · Actual $
                  {totalActual.toLocaleString()}
                  {project.budgetCap
                    ? ` · Cap $${project.budgetCap.toLocaleString()}`
                    : ""}
                </span>
              </div>
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="border-b border-slate-300 text-left text-slate-500">
                    <th className="py-1 font-semibold">Item</th>
                    <th className="py-1 font-semibold">Category</th>
                    <th className="py-1 text-right font-semibold">Est</th>
                    <th className="py-1 text-right font-semibold">Actual</th>
                    <th className="py-1 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {budgetItems.map((b) => (
                    <tr key={b.id} className="border-b border-slate-200">
                      <td className="py-1 font-medium text-slate-900">
                        {b.title}
                      </td>
                      <td className="py-1 capitalize text-slate-600">
                        {b.category}
                      </td>
                      <td className="py-1 text-right font-mono tabular-nums">
                        ${b.estimated}
                      </td>
                      <td className="py-1 text-right font-mono tabular-nums">
                        ${b.actual}
                      </td>
                      <td className="py-1 text-right text-slate-600">
                        {b.isPaid ? "Paid" : "Planned"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: SHOT LIST & TAKE LOG */}
      {sections.shotList && (
        <section
          className={`mt-8 space-y-5 ${
            sections.callSheet ? "print-break-before" : ""
          }`}
        >
          <h2 className="border-b border-slate-300 pb-1.5 text-[14px] font-bold uppercase tracking-[0.1em] text-slate-900">
            Shot List & Editor&apos;s Take Log
          </h2>

          {project.scenes.map((scene, sIdx) => {
            const sceneShots = project.shots.filter(
              (sh) => sh.sceneId === scene.id
            );
            return (
              <div key={scene.id} className="print-avoid-break">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 bg-slate-100 px-3 py-1.5">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-[13px] font-bold text-slate-900">
                      {String(sIdx + 1).padStart(2, "0")}. {scene.title}
                    </h3>
                    {scene.lookColors && scene.lookColors.length > 0 && (
                      <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-600">
                        <span className="inline-flex h-2.5 w-14 overflow-hidden rounded-sm border border-slate-300">
                          {scene.lookColors.map((hex) => (
                            <span
                              key={hex}
                              className="flex-1"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                        {scene.lookPreset && <span>{scene.lookPreset}</span>}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-600">
                    Day {scene.shootDay || 1} · {scene.location || "No location"} · {scene.timeOfDay}
                  </span>
                </div>

                {sceneShots.length === 0 ? (
                  <p className="px-3 text-[12px] text-slate-500">
                    No shots listed.
                  </p>
                ) : (
                  <table className="w-full border-collapse text-[12px]">
                    <thead>
                      <tr className="border-b border-slate-300 text-left text-[10px] uppercase tracking-wider text-slate-500">
                        <th className="w-8 py-1.5">Done</th>
                        <th className="w-12 py-1.5">Shot</th>
                        <th className="py-1.5">Description & Takes</th>
                        <th className="w-36 py-1.5">Framing / Move</th>
                        <th className="w-36 py-1.5">Lens / Settings</th>
                        <th className="w-12 py-1.5 text-right">Dur</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sceneShots.map((sh) => {
                        const takes = sh.takes || [];
                        return (
                          <tr
                            key={sh.id}
                            className="border-b border-slate-200 align-top"
                          >
                            <td className="py-2">
                              <span className="inline-block h-3.5 w-3.5 border border-slate-500 text-center font-mono text-[10px] leading-3">
                                {sh.isFilmed ? "✓" : ""}
                              </span>
                            </td>
                            <td className="py-2 font-mono font-bold tabular-nums">
                              {sh.shotNumber}
                            </td>
                            <td className="py-2 pr-3">
                              <p className="font-medium text-slate-900">
                                {sh.description || "Untitled Shot"}
                              </p>
                              {takes.length > 0 && (
                                <div className="mt-1 space-y-0.5 font-mono text-[10px] text-slate-600">
                                  {takes.map((tk) => (
                                    <p key={tk.id}>
                                      {tk.isCircleTake ? "★ " : "• "}T
                                      {tk.takeNumber} ({tk.rollClip})
                                      {tk.notes ? ` — ${tk.notes}` : ""}
                                    </p>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="py-2 pr-2 text-[11px] text-slate-700">
                              {sh.shotSize}
                              <span className="block text-slate-500">
                                {sh.movement}
                              </span>
                            </td>
                            <td className="py-2 pr-2 text-[11px] text-slate-700">
                              {sh.lens}
                              <span className="block text-[10px] text-slate-500">
                                {sh.cameraSettings}
                              </span>
                            </td>
                            <td className="py-2 text-right font-mono tabular-nums text-slate-700">
                              {sh.durationSec}s
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* SECTION 3: STORYBOARD CONTACT SHEET */}
      {sections.storyboards && (
        <section
          className={`mt-8 space-y-4 ${
            sections.callSheet || sections.shotList ? "print-break-before" : ""
          }`}
        >
          <h2 className="border-b border-slate-300 pb-1.5 text-[14px] font-bold uppercase tracking-[0.1em] text-slate-900">
            Storyboard Contact Sheet ({storyboardShots.length} sketched)
          </h2>

          {project.shots.length === 0 ? (
            <p className="text-[12px] text-slate-500">No shots planned yet.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {project.shots.map((sh) => {
                const sc = project.scenes.find((s) => s.id === sh.sceneId);
                return (
                  <div
                    key={sh.id}
                    className="print-avoid-break overflow-hidden rounded-lg border border-slate-300"
                  >
                    <div className="aspect-video w-full border-b border-slate-200 bg-slate-50">
                      {sh.storyboardUrl ? (
                        <img
                          src={sh.storyboardUrl}
                          alt={`Storyboard ${sh.shotNumber}`}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center p-4 text-center text-[11px] text-slate-400">
                          No sketch — {sh.shotSize} · {sh.movement}
                        </div>
                      )}
                    </div>
                    <div className="p-2.5">
                      <div className="flex items-baseline justify-between font-mono text-[11px] tabular-nums">
                        <strong className="text-slate-900">
                          Shot {sh.shotNumber}
                        </strong>
                        <span className="text-slate-500">
                          {sh.lens} · {sh.durationSec}s
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-800">
                        {sh.description || "Untitled Shot"}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        {sc?.title} · {sh.shotSize} · {sh.movement}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION 4: FULL SCRIPT */}
      {sections.script && project.fullScript.trim() && (
        <section className="print-break-before mt-8 space-y-3">
          <h2 className="border-b border-slate-300 pb-1.5 text-[14px] font-bold uppercase tracking-[0.1em] text-slate-900">
            Master Script
          </h2>
          <pre className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-slate-800">
            {project.fullScript}
          </pre>
        </section>
      )}
    </div>
  );
}

export function ProductionPacketModal({ project, onClose }: Props) {
  const [sections, setSections] = useState<PacketSections>({
    callSheet: true,
    shotList: true,
    storyboards: true,
    script: false,
  });

  const toggleSection = (key: keyof PacketSections) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      {/* Print-only clean document root */}
      <div className="print-packet-root">
        <PacketDocument project={project} sections={sections} />
      </div>

      {/* Screen-only Preview & Controls Modal */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="workspace-screen-only fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-md sm:p-6"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={SPRING}
          onClick={(e) => e.stopPropagation()}
          className="glass-modal flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px]"
        >
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b hairline-divider px-5 py-4 sm:px-6">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent)]">
                Printable Packet (PDF)
              </p>
              <h2 className="text-[18px] font-semibold tracking-[-0.02em]">
                {project.title}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="flex h-10 items-center gap-2 rounded-full bg-[var(--anchor-bg)] px-5 text-[13px] font-medium text-[var(--anchor-text)] transition-opacity hover:opacity-90"
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close print preview"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Section Toggles */}
          <div className="flex flex-wrap items-center gap-2 border-b hairline-divider px-5 py-3 sm:px-6">
            <span className="mr-1 text-[12px] text-[var(--text-secondary)]">
              Include:
            </span>
            {(
              [
                { key: "callSheet", label: "Call Sheet & Prep" },
                { key: "shotList", label: "Shot List & Take Log" },
                { key: "storyboards", label: "Storyboard Grid" },
                { key: "script", label: "Full Script" },
              ] as const
            ).map((opt) => {
              const active = sections[opt.key];
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => toggleSection(opt.key)}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Paper Preview Viewport */}
          <div className="flex-1 overflow-y-auto bg-slate-200/70 p-4 dark:bg-black/40 sm:p-6">
            <div className="mx-auto max-w-4xl overflow-hidden rounded-xl shadow-xl">
              <PacketDocument project={project} sections={sections} />
            </div>
          </div>
        </motion.div>
      </motion.div>
    </>
  );
}

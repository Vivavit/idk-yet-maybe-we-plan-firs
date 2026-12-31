"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  Check,
  Trash2,
  Backpack,
  CalendarClock,
  Users,
  MapPin,
  Wallet,
  CalendarDays,
  UserCheck,
  Pencil,
  X,
  Phone,
  ShieldAlert,
  CloudSun,
  Building2,
} from "lucide-react";
import {
  BudgetCategory,
  BudgetItem,
  CallSheetInfo,
  PrepCategory,
  PrepItem,
  Project,
  RosterDepartment,
  RosterMember,
  TimeOfDay,
} from "@/lib/types";
import { generateId } from "@/lib/db";
import { loadFriendProfile } from "@/lib/profile";

const ROSTER_DEPARTMENTS: RosterDepartment[] = [
  "Production",
  "Camera",
  "Lighting",
  "Sound",
  "Cast",
  "Art",
];

const EMPTY_CALL_SHEET: CallSheetInfo = {
  generalCallTime: "",
  shootAddress: "",
  parkingNotes: "",
  nearestHospital: "",
  weatherForecast: "",
  safetyNotes: "",
  roster: [],
};

type PrepSection = PrepCategory | "stripboard" | "budget";

const SECTIONS: {
  id: PrepSection;
  label: string;
  icon: React.ReactNode;
  placeholder: string;
}[] = [
  {
    id: "gear",
    label: "Gear",
    icon: <Backpack className="h-4 w-4" />,
    placeholder: "Add camera, lens, battery, mic...",
  },
  {
    id: "schedule",
    label: "Call Sheet",
    icon: <CalendarClock className="h-4 w-4" />,
    placeholder: "Add call time or shoot block...",
  },
  {
    id: "crew",
    label: "Crew",
    icon: <Users className="h-4 w-4" />,
    placeholder: "Add friend or crew role...",
  },
  {
    id: "location",
    label: "Locations",
    icon: <MapPin className="h-4 w-4" />,
    placeholder: "Add location or parking note...",
  },
  {
    id: "stripboard",
    label: "Stripboard",
    icon: <CalendarDays className="h-4 w-4" />,
    placeholder: "",
  },
  {
    id: "budget",
    label: "Budget",
    icon: <Wallet className="h-4 w-4" />,
    placeholder: "Add rental, props, coffee, transport...",
  },
];

const TOD_STRIP_STYLE: Record<TimeOfDay, string> = {
  Day: "bg-amber-500/12 text-amber-800 dark:text-amber-300",
  "Golden Hour": "bg-orange-500/14 text-orange-800 dark:text-orange-300",
  Night: "bg-indigo-500/14 text-indigo-800 dark:text-indigo-300",
  Indoor: "bg-slate-500/12 text-slate-700 dark:text-slate-300",
};

const BUDGET_CATEGORIES: { id: BudgetCategory; label: string }[] = [
  { id: "gear", label: "Gear / Rental" },
  { id: "location", label: "Location" },
  { id: "props", label: "Props / Wardrobe" },
  { id: "food", label: "Food / Travel" },
  { id: "other", label: "Other" },
];

function formatMoney(n: number): string {
  const safe = Number.isFinite(n) ? n : 0;
  return `$${safe.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

interface Props {
  project: Project;
  readOnly: boolean;
  onChange: (updated: Project) => void;
}

export function ShootPrepView({ project, readOnly, onChange }: Props) {
  const [section, setSection] = useState<PrepSection>("gear");

  // Checklist add state
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [timeSlot, setTimeSlot] = useState("");
  const [assignee, setAssignee] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");

  // Stripboard extra empty days & delete confirmation
  const [extraDays, setExtraDays] = useState(0);
  const [confirmingDeleteDay, setConfirmingDeleteDay] = useState<number | null>(
    null
  );

  // Checklist inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDetail, setEditDetail] = useState("");
  const [editTimeSlot, setEditTimeSlot] = useState("");
  const [editAssignee, setEditAssignee] = useState("");

  // Budget add state
  const [bdgCategory, setBdgCategory] = useState<BudgetCategory>("gear");
  const [bdgTitle, setBdgTitle] = useState("");
  const [bdgEst, setBdgEst] = useState("");
  const [bdgAct, setBdgAct] = useState("");
  const [bdgNotes, setBdgNotes] = useState("");

  // Call Sheet Roster add state
  const [rosterName, setRosterName] = useState("");
  const [rosterRole, setRosterRole] = useState("");
  const [rosterDept, setRosterDept] = useState<RosterDepartment>("Production");
  const [rosterCallTime, setRosterCallTime] = useState("");
  const [rosterPhone, setRosterPhone] = useState("");

  const callSheet: CallSheetInfo = project.callSheet || EMPTY_CALL_SHEET;

  const updateCallSheet = (patch: Partial<CallSheetInfo>) => {
    if (readOnly) return;
    onChange({
      ...project,
      callSheet: {
        ...callSheet,
        ...patch,
      },
    });
  };

  const addRosterMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !rosterName.trim()) return;
    const member: RosterMember = {
      id: generateId("rst"),
      name: rosterName.trim(),
      role: rosterRole.trim() || "Crew",
      department: rosterDept,
      callTime: rosterCallTime.trim() || callSheet.generalCallTime || "08:00",
      phone: rosterPhone.trim(),
    };
    updateCallSheet({
      roster: [...callSheet.roster, member],
    });
    setRosterName("");
    setRosterRole("");
    setRosterCallTime("");
    setRosterPhone("");
  };

  const removeRosterMember = (id: string) => {
    if (readOnly) return;
    updateCallSheet({
      roster: callSheet.roster.filter((m) => m.id !== id),
    });
  };

  const activeMeta = SECTIONS.find((s) => s.id === section)!;

  // Crew names autocomplete (Crew list + saved profile + existing assignees)
  const crewSuggestions = Array.from(
    new Set(
      [
        loadFriendProfile()?.name || "",
        ...project.prepItems
          .filter((i) => i.category === "crew")
          .map((i) => i.title.split("—")[0].split("-")[0].trim()),
        ...project.prepItems.map((i) => (i.assignee || "").trim()),
      ].filter(Boolean)
    )
  );

  // Checklist derivations
  const isChecklistSection =
    section !== "budget" && section !== "stripboard";
  const allSectionItems = isChecklistSection
    ? project.prepItems.filter((i) => i.category === section)
    : [];
  const sectionAssignees = Array.from(
    new Set(
      allSectionItems
        .map((i) => (i.assignee || "").trim())
        .filter(Boolean)
    )
  );
  const items = allSectionItems.filter((i) => {
    if (assigneeFilter === "all") return true;
    if (assigneeFilter === "unassigned") return !(i.assignee || "").trim();
    return (i.assignee || "").trim() === assigneeFilter;
  });
  const doneCount = allSectionItems.filter((i) => i.isDone).length;
  const pct =
    allSectionItems.length > 0
      ? Math.round((doneCount / allSectionItems.length) * 100)
      : 0;

  // Stripboard derivations
  const maxSceneDay = project.scenes.reduce(
    (max, sc) => Math.max(max, sc.shootDay || 1),
    1
  );
  const totalShootDays = Math.max(1, maxSceneDay + extraDays);
  const shootDayNumbers = Array.from(
    { length: totalShootDays },
    (_, idx) => idx + 1
  );

  const setSceneShootDay = (sceneId: string, day: number) => {
    if (readOnly) return;
    const updatedScenes = project.scenes.map((sc) =>
      sc.id === sceneId ? { ...sc, shootDay: day } : sc
    );
    const nextMaxSceneDay = updatedScenes.reduce(
      (max, sc) => Math.max(max, sc.shootDay || 1),
      1
    );
    const targetTotalDays = Math.max(totalShootDays, nextMaxSceneDay);
    setExtraDays(Math.max(0, targetTotalDays - nextMaxSceneDay));
    setConfirmingDeleteDay(null);
    onChange({
      ...project,
      scenes: updatedScenes,
    });
  };

  const deleteShootDay = (dayNum: number) => {
    if (readOnly || totalShootDays <= 1) return;
    const nextTotalDays = Math.max(1, totalShootDays - 1);

    // If deleting a trailing empty extra day (e.g. Day 3 when scenes only go up to Day 2)
    if (dayNum > maxSceneDay) {
      setExtraDays(Math.max(0, nextTotalDays - maxSceneDay));
      setConfirmingDeleteDay(null);
      return;
    }

    // Reassign scenes on dayNum to adjacent day and shift later days down by 1
    const updatedScenes = project.scenes.map((sc) => {
      const currentDay = sc.shootDay || 1;
      if (currentDay === dayNum) {
        return { ...sc, shootDay: Math.max(1, dayNum - 1) };
      }
      if (currentDay > dayNum) {
        return { ...sc, shootDay: currentDay - 1 };
      }
      return sc;
    });

    const nextMaxSceneDay = updatedScenes.reduce(
      (max, sc) => Math.max(max, sc.shootDay || 1),
      1
    );
    setExtraDays(Math.max(0, nextTotalDays - nextMaxSceneDay));
    setConfirmingDeleteDay(null);
    onChange({
      ...project,
      scenes: updatedScenes,
    });
  };

  const autoGroupScenesByLocation = () => {
    if (readOnly || project.scenes.length === 0) return;
    const locToDay = new Map<string, number>();
    let nextDay = 1;
    const updated = project.scenes.map((sc) => {
      const key = (sc.location || "general").trim().toLowerCase();
      if (!locToDay.has(key)) {
        locToDay.set(key, nextDay++);
      }
      return { ...sc, shootDay: locToDay.get(key)! };
    });
    setExtraDays(0);
    setConfirmingDeleteDay(null);
    onChange({ ...project, scenes: updated });
  };

  // Budget derivations
  const budgetItems = project.budgetItems || [];
  const budgetCap = project.budgetCap || 0;
  const totalEstimated = budgetItems.reduce(
    (sum, item) => sum + (Number(item.estimated) || 0),
    0
  );
  const totalActual = budgetItems.reduce(
    (sum, item) => sum + (Number(item.actual) || 0),
    0
  );
  const remaining = budgetCap > 0 ? budgetCap - totalActual : 0;
  const isOverBudget = budgetCap > 0 && totalActual > budgetCap;
  const isNearCap =
    budgetCap > 0 && !isOverBudget && totalActual >= budgetCap * 0.85;

  // Checklist handlers
  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !isChecklistSection || !title.trim()) return;
    const next: PrepItem = {
      id: generateId("prp"),
      category: section,
      title: title.trim(),
      detail: detail.trim(),
      timeSlot: section === "schedule" ? timeSlot.trim() : "",
      assignee: assignee.trim() || undefined,
      isDone: false,
    };
    onChange({
      ...project,
      prepItems: [...project.prepItems, next],
    });
    setTitle("");
    setDetail("");
    setTimeSlot("");
    setAssignee("");
  };

  const toggleItem = (id: string) => {
    if (readOnly || editingId === id) return;
    onChange({
      ...project,
      prepItems: project.prepItems.map((i) =>
        i.id === id ? { ...i, isDone: !i.isDone } : i
      ),
    });
  };

  const startEditItem = (item: PrepItem) => {
    if (readOnly) return;
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditDetail(item.detail);
    setEditTimeSlot(item.timeSlot || "");
    setEditAssignee(item.assignee || "");
  };

  const saveEditItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || readOnly || !editTitle.trim()) return;
    onChange({
      ...project,
      prepItems: project.prepItems.map((i) =>
        i.id === editingId
          ? {
              ...i,
              title: editTitle.trim(),
              detail: editDetail.trim(),
              timeSlot: i.category === "schedule" ? editTimeSlot.trim() : "",
              assignee: editAssignee.trim() || undefined,
            }
          : i
      ),
    });
    setEditingId(null);
  };

  const deleteItem = (id: string) => {
    if (readOnly) return;
    onChange({
      ...project,
      prepItems: project.prepItems.filter((i) => i.id !== id),
    });
    if (editingId === id) setEditingId(null);
  };

  // Budget handlers
  const addBudgetItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !bdgTitle.trim()) return;
    const item: BudgetItem = {
      id: generateId("bdg"),
      category: bdgCategory,
      title: bdgTitle.trim(),
      estimated: Math.max(0, Number(bdgEst) || 0),
      actual: Math.max(0, Number(bdgAct) || 0),
      isPaid: Number(bdgAct) > 0,
      notes: bdgNotes.trim(),
    };
    onChange({
      ...project,
      budgetItems: [...budgetItems, item],
    });
    setBdgTitle("");
    setBdgEst("");
    setBdgAct("");
    setBdgNotes("");
  };

  const updateBudgetItem = (id: string, patch: Partial<BudgetItem>) => {
    if (readOnly) return;
    onChange({
      ...project,
      budgetItems: budgetItems.map((b) =>
        b.id === id ? { ...b, ...patch } : b
      ),
    });
  };

  const deleteBudgetItem = (id: string) => {
    if (readOnly) return;
    onChange({
      ...project,
      budgetItems: budgetItems.filter((b) => b.id !== id),
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Category Segmented Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap rounded-full bg-[var(--bg-subtle)] p-1">
          {SECTIONS.map((sec) => {
            const active = section === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  setSection(sec.id);
                  setEditingId(null);
                  setAssigneeFilter("all");
                }}
                className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="prep-cat-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--bg-surface-solid)] shadow-sm"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {sec.icon}
                  {sec.label}
                </span>
              </button>
            );
          })}
        </div>

        {isChecklistSection ? (
          <span className="font-mono text-[13px] tabular-nums text-[var(--text-secondary)]">
            <strong className="font-semibold text-[var(--text-primary)]">
              {doneCount}/{allSectionItems.length}
            </strong>{" "}
            ready
          </span>
        ) : section === "stripboard" ? (
          <span className="font-mono text-[13px] tabular-nums text-[var(--text-secondary)]">
            <strong className="font-semibold text-[var(--text-primary)]">
              {totalShootDays} {totalShootDays === 1 ? "day" : "days"}
            </strong>{" "}
            · {project.scenes.length} scenes
          </span>
        ) : (
          <span className="font-mono text-[13px] tabular-nums text-[var(--text-secondary)]">
            <strong className="font-semibold text-[var(--text-primary)]">
              {formatMoney(totalActual)}
            </strong>{" "}
            spent
            {budgetCap > 0 && ` / ${formatMoney(budgetCap)} cap`}
          </span>
        )}
      </div>

      {/* Crew autocomplete list */}
      <datalist id="crew-assignee-list">
        {crewSuggestions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {/* CHECKLIST VIEW (Gear, Call Sheet, Crew, Locations) */}
      {isChecklistSection ? (
        <div className="space-y-6">
          {/* Structured Production Call Sheet & Cast/Crew Roster (Call Sheet tab) */}
          {section === "schedule" && (
            <>
              <section className="surface-card rounded-[28px] p-6 sm:p-8">
                <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--accent)]">
                      Production Call Sheet · Page 1 of PDF Packet
                    </p>
                    <h3 className="mt-0.5 text-[18px] font-semibold tracking-[-0.015em]">
                      Call Details, Logistics & Safety
                    </h3>
                  </div>
                  <span className="font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                    Shoot Date: {project.shootDate || "TBD"}
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                      <CalendarClock className="h-3.5 w-3.5" />
                      General Crew Call
                    </label>
                    <input
                      type="text"
                      disabled={readOnly}
                      value={callSheet.generalCallTime}
                      onChange={(e) =>
                        updateCallSheet({ generalCallTime: e.target.value })
                      }
                      placeholder="e.g. 07:30 AM"
                      className="w-full rounded-[14px] bg-[var(--bg-subtle)] px-3.5 py-2.5 font-mono text-[13.5px] tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                      <MapPin className="h-3.5 w-3.5" />
                      Shoot Address & Basecamp
                    </label>
                    <input
                      type="text"
                      disabled={readOnly}
                      value={callSheet.shootAddress}
                      onChange={(e) =>
                        updateCallSheet({ shootAddress: e.target.value })
                      }
                      placeholder="Street address, building entrance, room/floor..."
                      className="w-full rounded-[14px] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                      <CloudSun className="h-3.5 w-3.5" />
                      Weather / Sunrise & Sunset
                    </label>
                    <input
                      type="text"
                      disabled={readOnly}
                      value={callSheet.weatherForecast}
                      onChange={(e) =>
                        updateCallSheet({ weatherForecast: e.target.value })
                      }
                      placeholder="e.g. 24°C Clear · Sunset 18:15"
                      className="w-full rounded-[14px] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                      <Building2 className="h-3.5 w-3.5" />
                      Parking & Load-In
                    </label>
                    <input
                      type="text"
                      disabled={readOnly}
                      value={callSheet.parkingNotes}
                      onChange={(e) =>
                        updateCallSheet({ parkingNotes: e.target.value })
                      }
                      placeholder="Lot B free parking, freight elevator code..."
                      className="w-full rounded-[14px] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Nearest Hospital / Urgent Care
                    </label>
                    <input
                      type="text"
                      disabled={readOnly}
                      value={callSheet.nearestHospital}
                      onChange={(e) =>
                        updateCallSheet({ nearestHospital: e.target.value })
                      }
                      placeholder="Hospital name & address (5 min away)"
                      className="w-full rounded-[14px] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                      Safety, Wi-Fi & Set Rules
                    </label>
                    <input
                      type="text"
                      disabled={readOnly}
                      value={callSheet.safetyNotes}
                      onChange={(e) =>
                        updateCallSheet({ safetyNotes: e.target.value })
                      }
                      placeholder="Quiet on set during audio, sandbag all C-stands, coffee & water at basecamp..."
                      className="w-full rounded-[14px] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                    />
                  </div>
                </div>
              </section>

              {/* Cast & Crew Call Roster */}
              <section className="surface-card rounded-[28px] p-6 sm:p-8">
                <div className="mb-4 flex items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-[16px] font-semibold tracking-[-0.015em]">
                      Cast & Crew Roster
                    </h3>
                    <p className="text-[12px] text-[var(--text-secondary)]">
                      Individual call times and phone contacts printed on your PDF Call Sheet.
                    </p>
                  </div>
                  <span className="font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                    {callSheet.roster.length}{" "}
                    {callSheet.roster.length === 1 ? "person" : "people"}
                  </span>
                </div>

                {!readOnly && (
                  <form
                    onSubmit={addRosterMember}
                    className="mb-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.1fr_120px_96px_1.1fr_auto]"
                  >
                    <input
                      type="text"
                      required
                      value={rosterName}
                      onChange={(e) => setRosterName(e.target.value)}
                      placeholder="Name"
                      className="rounded-full bg-[var(--bg-subtle)] px-3.5 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                    />
                    <input
                      type="text"
                      value={rosterRole}
                      onChange={(e) => setRosterRole(e.target.value)}
                      placeholder="Role (DP, Lead Actor...)"
                      className="rounded-full bg-[var(--bg-subtle)] px-3.5 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                    />
                    <select
                      value={rosterDept}
                      onChange={(e) =>
                        setRosterDept(e.target.value as RosterDepartment)
                      }
                      aria-label="Department"
                      className="rounded-full bg-[var(--bg-subtle)] px-3 py-2 text-[12.5px] font-medium text-[var(--text-primary)] focus:outline-none"
                    >
                      {ROSTER_DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={rosterCallTime}
                      onChange={(e) => setRosterCallTime(e.target.value)}
                      placeholder={callSheet.generalCallTime || "07:30"}
                      className="rounded-full bg-[var(--bg-subtle)] px-3 py-2 font-mono text-[12.5px] tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                    />
                    <input
                      type="text"
                      value={rosterPhone}
                      onChange={(e) => setRosterPhone(e.target.value)}
                      placeholder="Phone / Handle"
                      className="rounded-full bg-[var(--bg-subtle)] px-3.5 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                    />
                    <button
                      type="submit"
                      className="flex h-9 items-center justify-center gap-1 rounded-full bg-[var(--anchor-bg)] px-4 text-[12.5px] font-medium text-[var(--anchor-text)] hover:opacity-90 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </form>
                )}

                {callSheet.roster.length === 0 ? (
                  <div className="rounded-[18px] bg-[var(--bg-subtle)] px-4 py-6 text-center text-[12.5px] text-[var(--text-secondary)]">
                    No cast or crew on the call roster yet. Add names, roles, call times, and contacts above.
                  </div>
                ) : (
                  <div className="divide-y hairline-divider">
                    {callSheet.roster.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                              {m.name}
                            </span>
                            <span className="text-[12.5px] text-[var(--text-secondary)]">
                              {m.role} · {m.department}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-[12.5px]">
                          <span className="font-mono font-semibold tabular-nums text-[var(--accent)]">
                            {m.callTime || "—"}
                          </span>
                          {m.phone && (
                            <span className="flex items-center gap-1 font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                              <Phone className="h-3 w-3" />
                              {m.phone}
                            </span>
                          )}
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => removeRosterMember(m.id)}
                              aria-label={`Remove ${m.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          <section className="surface-card rounded-[28px] p-6 sm:p-8">
          {/* Progress Hairline */}
          <div className="mb-6">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-secondary)]">
              <span className="font-medium uppercase tracking-[0.12em]">
                {section === "schedule"
                  ? "Shoot Day Timeline"
                  : `${activeMeta.label} Checklist`}
              </span>
              <span className="font-mono tabular-nums">{pct}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <motion.div
                className="h-full rounded-full bg-[var(--accent)]"
                initial={false}
                animate={{ width: `${pct}%` }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              />
            </div>
          </div>

          {/* Quick Add Form with Crew Assignee */}
          {!readOnly && (
            <form
              onSubmit={addItem}
              className="mb-5 flex flex-col gap-2.5 sm:flex-row"
            >
              {section === "schedule" && (
                <input
                  type="text"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  placeholder="07:00"
                  className="w-full rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 font-mono text-[14px] tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)] sm:w-24"
                />
              )}
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={activeMeta.placeholder}
                className="flex-1 rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
              />
              <input
                type="text"
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                placeholder="Note (optional)"
                className="w-full rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)] sm:w-44"
              />
              {section !== "crew" && (
                <input
                  type="text"
                  list="crew-assignee-list"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  placeholder="Assign friend"
                  className="w-full rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)] sm:w-36"
                />
              )}
              <button
                type="submit"
                className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--anchor-bg)] px-5 text-[13px] font-medium text-[var(--anchor-text)] transition-opacity hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </form>
          )}

          {/* Crew Assignee Filter Bar */}
          {sectionAssignees.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-[var(--text-secondary)]">
                Owner:
              </span>
              {["all", ...sectionAssignees, "unassigned"].map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setAssigneeFilter(name)}
                  className={`rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                    assigneeFilter === name
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {name === "all"
                    ? "Everyone"
                    : name === "unassigned"
                      ? "Unassigned"
                      : name}
                </button>
              ))}
            </div>
          )}

          {/* Checklist Rows with Inline Editing */}
          {items.length === 0 ? (
            <div className="rounded-[20px] bg-[var(--bg-subtle)] px-5 py-10 text-center text-[13px] text-[var(--text-secondary)]">
              Nothing added under {activeMeta.label.toLowerCase()} yet.
            </div>
          ) : (
            <div className="divide-y hairline-divider">
              {items.map((item) => {
                const isEditing = editingId === item.id;
                if (isEditing) {
                  return (
                    <form
                      key={item.id}
                      onSubmit={saveEditItem}
                      className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center"
                    >
                      {item.category === "schedule" && (
                        <input
                          type="text"
                          value={editTimeSlot}
                          onChange={(e) => setEditTimeSlot(e.target.value)}
                          placeholder="07:00"
                          className="w-full rounded-full bg-[var(--bg-subtle)] px-3.5 py-2 font-mono text-[13px] tabular-nums text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)] sm:w-24"
                        />
                      )}
                      <input
                        type="text"
                        autoFocus
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        className="flex-1 rounded-full bg-[var(--bg-subtle)] px-3.5 py-2 text-[14px] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                      />
                      <input
                        type="text"
                        value={editDetail}
                        onChange={(e) => setEditDetail(e.target.value)}
                        placeholder="Note"
                        className="w-full rounded-full bg-[var(--bg-subtle)] px-3.5 py-2 text-[13px] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)] sm:w-44"
                      />
                      {item.category !== "crew" && (
                        <input
                          type="text"
                          list="crew-assignee-list"
                          value={editAssignee}
                          onChange={(e) => setEditAssignee(e.target.value)}
                          placeholder="Assignee"
                          className="w-full rounded-full bg-[var(--bg-subtle)] px-3.5 py-2 text-[13px] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)] sm:w-32"
                        />
                      )}
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="submit"
                          aria-label="Save edit"
                          className="flex h-9 items-center gap-1 rounded-full bg-[var(--anchor-bg)] px-3.5 text-[12px] font-medium text-[var(--anchor-text)]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel edit"
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </form>
                  );
                }

                return (
                  <div
                    key={item.id}
                    onClick={() => toggleItem(item.id)}
                    className="group flex cursor-pointer items-center justify-between gap-4 py-4 first:pt-1 last:pb-1"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          item.isDone
                            ? "border-transparent bg-[var(--accent)] text-white"
                            : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
                        }`}
                      >
                        {item.isDone && <Check className="h-3.5 w-3.5" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {item.timeSlot && (
                            <span className="font-mono text-[12px] font-semibold tabular-nums text-[var(--accent)]">
                              {item.timeSlot}
                            </span>
                          )}
                          <p
                            className={`truncate text-[15px] font-medium ${
                              item.isDone ? "line-through opacity-50" : ""
                            }`}
                          >
                            {item.title}
                          </p>
                          {item.assignee && (
                            <span className="flex items-center gap-1 text-[11.5px] font-medium text-[var(--accent)]">
                              <UserCheck className="h-3 w-3" />
                              {item.assignee}
                            </span>
                          )}
                        </div>
                        {item.detail && (
                          <p className="mt-0.5 truncate text-[13px] text-[var(--text-secondary)]">
                            {item.detail}
                          </p>
                        )}
                      </div>
                    </div>

                    {!readOnly && (
                      <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditItem(item);
                          }}
                          aria-label="Edit item"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteItem(item.id);
                          }}
                          aria-label="Delete item"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
        </div>
      ) : section === "stripboard" ? (
        /* MULTI-DAY STRIPBOARD SCHEDULE VIEW */
        <div className="space-y-5">
          <section className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-[24px] p-5 sm:px-6">
            <div>
              <h3 className="text-[16px] font-semibold tracking-[-0.01em]">
                Multi-Day Shoot Stripboard
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                Group scenes by location and shoot day to minimize company moves.
              </p>
            </div>
            {!readOnly && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={autoGroupScenesByLocation}
                  className="rounded-full bg-[var(--bg-subtle)] px-3.5 py-2 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] whitespace-nowrap"
                >
                  Auto-Group by Location
                </button>
                <button
                  type="button"
                  onClick={() => setExtraDays((d) => d + 1)}
                  className="flex items-center gap-1.5 rounded-full bg-[var(--anchor-bg)] px-4 py-2 text-[12px] font-medium text-[var(--anchor-text)] transition-opacity hover:opacity-90 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Shoot Day
                </button>
              </div>
            )}
          </section>

          <div className="space-y-4">
            {shootDayNumbers.map((dayNum) => {
              const dayScenes = project.scenes.filter(
                (sc) => (sc.shootDay || 1) === dayNum
              );
              const dayShots = dayScenes.flatMap((sc) =>
                project.shots.filter((sh) => sh.sceneId === sc.id)
              );
              const dayDuration = dayShots.reduce(
                (sum, sh) => sum + (Number(sh.durationSec) || 0),
                0
              );
              const dayLocations = Array.from(
                new Set(dayScenes.map((s) => s.location).filter(Boolean))
              );

              return (
                <section
                  key={dayNum}
                  className="surface-card rounded-[26px] p-5 sm:p-6"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-[16px] font-semibold tracking-[-0.01em]">
                        Shoot Day {dayNum}
                      </h4>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {dayLocations.length > 0
                          ? dayLocations.join(" · ")
                          : "No locations assigned"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                        {dayScenes.length}{" "}
                        {dayScenes.length === 1 ? "scene" : "scenes"} ·{" "}
                        {dayShots.length}{" "}
                        {dayShots.length === 1 ? "shot" : "shots"} · ~
                        {dayDuration}s footage
                      </span>
                      {!readOnly && totalShootDays > 1 && (
                        confirmingDeleteDay === dayNum ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => deleteShootDay(dayNum)}
                              className="rounded-full bg-red-600 px-3 py-1 text-[11.5px] font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap"
                            >
                              Move to Day {Math.max(1, dayNum - 1)} & Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingDeleteDay(null)}
                              aria-label="Cancel delete shoot day"
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (dayScenes.length === 0) {
                                deleteShootDay(dayNum);
                              } else {
                                setConfirmingDeleteDay(dayNum);
                              }
                            }}
                            title={`Delete Shoot Day ${dayNum}`}
                            aria-label={`Delete Shoot Day ${dayNum}`}
                            className="flex h-8 items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 text-[11.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-red-500/12 hover:text-red-600 dark:hover:text-red-400 whitespace-nowrap"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {dayScenes.length === 0 ? (
                    <div className="rounded-[18px] bg-[var(--bg-subtle)] px-4 py-6 text-center text-[12.5px] text-[var(--text-secondary)]">
                      No scenes scheduled on Day {dayNum}. Use the day dropdown on any scene to move it here.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {dayScenes.map((sc) => {
                        const scIdx = project.scenes.findIndex(
                          (item) => item.id === sc.id
                        );
                        const scShots = project.shots.filter(
                          (sh) => sh.sceneId === sc.id
                        );
                        const scFilmed = scShots.filter(
                          (sh) => sh.isFilmed
                        ).length;
                        const scSec = scShots.reduce(
                          (sum, sh) => sum + (Number(sh.durationSec) || 0),
                          0
                        );

                        return (
                          <div
                            key={sc.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-[var(--bg-subtle)] px-4 py-3"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                                <span className="font-mono font-semibold tabular-nums text-[var(--accent)]">
                                  SC {String(scIdx + 1).padStart(2, "0")}
                                </span>
                                <span
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                    TOD_STRIP_STYLE[sc.timeOfDay]
                                  }`}
                                >
                                  {sc.timeOfDay}
                                </span>
                                <span className="truncate font-medium text-[var(--text-primary)]">
                                  {sc.title}
                                </span>
                              </div>
                              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                                {sc.location || "No location"} ·{" "}
                                <span className="font-mono tabular-nums">
                                  {scFilmed}/{scShots.length} shots · ~{scSec}s
                                </span>
                                {sc.continuityNotes
                                  ? ` · Continuity: ${sc.continuityNotes}`
                                  : ""}
                              </p>
                            </div>

                            {!readOnly && (
                              <select
                                aria-label={`Move ${sc.title} to another shoot day`}
                                value={sc.shootDay || 1}
                                onChange={(e) =>
                                  setSceneShootDay(
                                    sc.id,
                                    Math.max(1, Number(e.target.value) || 1)
                                  )
                                }
                                className="rounded-full bg-[var(--bg-surface-solid)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] focus:outline-none"
                              >
                                {shootDayNumbers.map((d) => (
                                  <option key={d} value={d}>
                                    Day {d}
                                  </option>
                                ))}
                                <option value={totalShootDays + 1}>
                                  + Day {totalShootDays + 1}
                                </option>
                              </select>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        /* BUDGET TRACKER VIEW */
        <div className="space-y-6">
          {/* Summary Strip */}
          <section className="surface-card rounded-[28px] p-6 sm:p-7">
            <div className="grid gap-5 sm:grid-cols-4">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  Target Budget Cap
                </label>
                <div className="mt-1.5 flex items-baseline gap-1">
                  <span className="font-mono text-[18px] text-[var(--text-secondary)]">
                    $
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="10"
                    disabled={readOnly}
                    value={budgetCap || ""}
                    onChange={(e) =>
                      onChange({
                        ...project,
                        budgetCap: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    placeholder="0"
                    className="w-28 bg-transparent font-mono text-[24px] font-semibold tabular-nums text-[var(--text-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  Estimated Total
                </p>
                <p className="mt-1.5 font-mono text-[24px] font-semibold tabular-nums">
                  {formatMoney(totalEstimated)}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  Actual Spent
                </p>
                <p className="mt-1.5 font-mono text-[24px] font-semibold tabular-nums">
                  {formatMoney(totalActual)}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  {isOverBudget ? "Over Budget" : "Remaining"}
                </p>
                <p
                  className={`mt-1.5 font-mono text-[24px] font-semibold tabular-nums ${
                    isOverBudget
                      ? "text-red-600 dark:text-red-400"
                      : isNearCap
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {budgetCap > 0
                    ? `${isOverBudget ? "-" : ""}${formatMoney(
                        Math.abs(remaining)
                      )}`
                    : "—"}
                </p>
              </div>
            </div>

            {budgetCap > 0 && (
              <div className="mt-5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isOverBudget
                        ? "bg-red-500"
                        : isNearCap
                        ? "bg-amber-500"
                        : "bg-[var(--accent)]"
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((totalActual / budgetCap) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Budget Line Items Card */}
          <section className="surface-card rounded-[28px] p-6 sm:p-8">
            {!readOnly && (
              <form
                onSubmit={addBudgetItem}
                className="mb-6 grid gap-2.5 lg:grid-cols-[150px_1.5fr_110px_110px_1fr_auto]"
              >
                <select
                  value={bdgCategory}
                  onChange={(e) =>
                    setBdgCategory(e.target.value as BudgetCategory)
                  }
                  className="rounded-full bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--text-primary)] focus:outline-none"
                >
                  {BUDGET_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={bdgTitle}
                  onChange={(e) => setBdgTitle(e.target.value)}
                  placeholder="Expense item (e.g., SD cards, coffee, parking)..."
                  className="rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={bdgEst}
                  onChange={(e) => setBdgEst(e.target.value)}
                  placeholder="Est $"
                  className="rounded-full bg-[var(--bg-subtle)] px-3.5 py-2.5 font-mono text-[13px] tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={bdgAct}
                  onChange={(e) => setBdgAct(e.target.value)}
                  placeholder="Actual $"
                  className="rounded-full bg-[var(--bg-subtle)] px-3.5 py-2.5 font-mono text-[13px] tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)]"
                />
                <input
                  type="text"
                  value={bdgNotes}
                  onChange={(e) => setBdgNotes(e.target.value)}
                  placeholder="Note"
                  className="rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex h-10 items-center justify-center gap-1.5 rounded-full bg-[var(--anchor-bg)] px-5 text-[13px] font-medium text-[var(--anchor-text)] hover:opacity-90"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </button>
              </form>
            )}

            {budgetItems.length === 0 ? (
              <div className="rounded-[20px] bg-[var(--bg-subtle)] px-5 py-10 text-center text-[13px] text-[var(--text-secondary)]">
                No budget line items yet. Track rentals, props, meals, and travel above.
              </div>
            ) : (
              <div className="divide-y hairline-divider">
                {budgetItems.map((b) => {
                  const catLabel =
                    BUDGET_CATEGORIES.find((c) => c.id === b.category)?.label ||
                    b.category;
                  return (
                    <div
                      key={b.id}
                      className="flex flex-col gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <button
                          type="button"
                          disabled={readOnly}
                          onClick={() =>
                            updateBudgetItem(b.id, { isPaid: !b.isPaid })
                          }
                          title={b.isPaid ? "Mark unpaid" : "Mark paid"}
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            b.isPaid
                              ? "border-transparent bg-emerald-600 text-white"
                              : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
                          }`}
                        >
                          {b.isPaid && <Check className="h-3.5 w-3.5" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <input
                              type="text"
                              disabled={readOnly}
                              value={b.title}
                              onChange={(e) =>
                                updateBudgetItem(b.id, {
                                  title: e.target.value,
                                })
                              }
                              className="min-w-[140px] flex-1 bg-transparent text-[15px] font-medium text-[var(--text-primary)] focus:outline-none"
                            />
                            <span className="text-[12px] text-[var(--text-secondary)]">
                              {catLabel} · {b.isPaid ? "Paid" : "Planned"}
                            </span>
                          </div>
                          {b.notes && (
                            <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                              {b.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-3">
                        <label className="flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                          <span>Est $</span>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            disabled={readOnly}
                            value={b.estimated}
                            onChange={(e) =>
                              updateBudgetItem(b.id, {
                                estimated: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                            className="w-16 bg-transparent text-right text-[var(--text-primary)] focus:outline-none"
                          />
                        </label>
                        <label className="flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                          <span>Act $</span>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            disabled={readOnly}
                            value={b.actual}
                            onChange={(e) =>
                              updateBudgetItem(b.id, {
                                actual: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                            className="w-16 bg-transparent text-right font-semibold text-[var(--text-primary)] focus:outline-none"
                          />
                        </label>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => deleteBudgetItem(b.id)}
                            aria-label="Delete expense"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

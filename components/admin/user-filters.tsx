"use client";

import { useEffect, useId, useRef, useState } from "react";
import { btnSecondary, inputCls } from "@/components/forms/fields";
import { FilterChip } from "@/components/ui/filter-chip";
import { Icon } from "@/components/ui/icon";
import type { RoleDef } from "@/lib/access";
import { CLASSIFICATIONS, CLASSIFICATION_META, FRONTS, FRONT_META, TEAM_CLUSTERS, TEAM_CLUSTER_META } from "@/lib/domain";
import { NONE, type UserQuery } from "@/lib/user-table";
import { cn } from "@/lib/utils";

type FilterKey = "role" | "status" | "team" | "clearance" | "front";
const STATUS_LABEL = { active: "Aktif", inactive: "Nonaktif", pending: "Menunggu" } as const;

/** Kolom cari + satu tombol Filter (panel berisi semua saringan) + chip saringan aktif. */
export function UserFilters({ q, roles, onChange, onReset }: { q: UserQuery; roles: RoleDef[]; onChange: (patch: Partial<UserQuery>) => void; onReset: () => void }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    wrap.current?.querySelector<HTMLSelectElement>("select")?.focus();
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const valueLabel: Record<FilterKey, (v: string) => string> = {
    role: (v) => (v === NONE ? "Belum ada peran" : (roles.find((r) => r.id === v)?.label ?? v)),
    status: (v) => STATUS_LABEL[v as keyof typeof STATUS_LABEL],
    team: (v) => (v === NONE ? "Lintas tim" : TEAM_CLUSTER_META[v as keyof typeof TEAM_CLUSTER_META].label),
    clearance: (v) => CLASSIFICATION_META[v as keyof typeof CLASSIFICATION_META].label,
    front: (v) => (v === NONE ? "Tanpa akses front" : FRONT_META[v as keyof typeof FRONT_META].label),
  };
  const fields: { key: FilterKey; label: string; options: [string, string][] }[] = [
    { key: "role", label: "Peran", options: [...roles.map((r): [string, string] => [r.id, r.label]), [NONE, "Belum ada peran"]] },
    { key: "status", label: "Status", options: Object.entries(STATUS_LABEL) },
    { key: "team", label: "Tim", options: [...TEAM_CLUSTERS.map((c): [string, string] => [c, TEAM_CLUSTER_META[c].label]), [NONE, "Lintas tim"]] },
    { key: "clearance", label: "Clearance", options: CLASSIFICATIONS.map((c): [string, string] => [c, CLASSIFICATION_META[c].label]) },
    { key: "front", label: "Front", options: [...FRONTS.map((f): [string, string] => [f, FRONT_META[f].label]), [NONE, "Tanpa akses front"]] },
  ];
  const active = fields.filter((f) => q[f.key] !== "");

  return (
    <div className="flex flex-col gap-gutter-sm border-b border-white/[0.07] p-gutter-md">
      <div role="search" aria-label="Cari dan saring pengguna" className="flex items-center gap-gutter-sm">
        <label className="relative flex min-w-0 flex-1 items-center">
          <Icon name="search" className="pointer-events-none absolute left-3 text-[18px] text-dark-on-surface-variant" />
          <input type="search" value={q.q} onChange={(e) => onChange({ q: e.target.value })} maxLength={100} placeholder="Cari nama, email, unit, peran…" aria-label="Cari pengguna" className={cn(inputCls, "h-9 pl-9 text-body-sm")} />
        </label>
        <div ref={wrap} className="relative">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-haspopup="dialog"
            onClick={() => setOpen((o) => !o)}
            className={cn(btnSecondary, "h-9 px-3 py-0", active.length > 0 && "border-cyan-300/40 text-dark-primary")}
          >
            <Icon name="filter_list" className="text-[18px]" />
            Filter
            {active.length > 0 && <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-cyan-400/20 px-1 font-mono text-[11px] tabular-nums">{active.length}</span>}
          </button>
          {open && (
            <div id={panelId} role="dialog" aria-label="Saring pengguna" className="surface absolute right-0 top-full z-30 mt-2 flex w-[min(88vw,340px)] flex-col gap-gutter-sm p-gutter-md shadow-2xl">
              {fields.map((f) => (
                <label key={f.key} className="grid grid-cols-[84px_1fr] items-center gap-gutter-sm text-body-sm text-dark-on-surface-variant">
                  {f.label}
                  <select value={q[f.key]} onChange={(e) => onChange({ [f.key]: e.target.value })} className={cn(inputCls, "h-9 py-0 text-body-sm")}>
                    <option value="">Semua</option>
                    {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
              ))}
              <div className="mt-1 flex justify-between gap-gutter-sm border-t border-white/[0.07] pt-gutter-sm">
                <button type="button" onClick={onReset} disabled={!active.length && !q.q} className={cn(btnSecondary, "h-8 px-3 py-0")}><Icon name="filter_alt_off" className="text-[16px]" />Reset</button>
                <button type="button" onClick={() => setOpen(false)} className={cn(btnSecondary, "h-8 px-3 py-0")}>Selesai</button>
              </div>
            </div>
          )}
        </div>
      </div>
      {active.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Saringan aktif">
          {active.map((f) => (
            <FilterChip key={f.key} label={`${f.label}: ${valueLabel[f.key](q[f.key])}`} removeLabel={`Hapus saringan ${f.label}`} onRemove={() => onChange({ [f.key]: "" })} />
          ))}
          {active.length > 1 && <button type="button" onClick={onReset} className="px-1 text-body-sm text-dark-on-surface-variant underline-offset-2 hover:text-dark-on-surface hover:underline">Hapus semua</button>}
        </div>
      )}
    </div>
  );
}

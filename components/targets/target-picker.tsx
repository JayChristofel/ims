"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import type { Front } from "@/lib/domain";
import { useTargets } from "@/lib/queries";
import { TARGET_TYPE_LABEL, TARGET_TYPES, type TargetType } from "@/lib/targets";
import { cn } from "@/lib/utils";
import { useTargetStore } from "@/stores/target-store";

/** Pilih sasaran prioritas (dipisah Perorangan / Organisasi). Pilihan berlaku untuk semua menu pada front ini. */
export function TargetPicker({ front, className, listClassName }: { front: Front; className?: string; listClassName?: string }) {
  const [type, setType] = useState<TargetType>("person");
  const { targets, isPending } = useTargets(front);
  const selected = useTargetStore((s) => s.selected[front]);
  const toggle = useTargetStore((s) => s.toggle);
  const clear = useTargetStore((s) => s.clear);
  const keys = new Set(selected.map((t) => t.key));

  return (
    <fieldset className={cn("flex min-w-0 flex-col gap-gutter-sm", className)}>
      <legend className="sr-only">Sasaran prioritas</legend>
      <div className="flex items-center justify-between px-gutter-sm">
        <span className="eyebrow">Sasaran Prioritas{selected.length > 0 && ` · ${selected.length}`}</span>
        {selected.length > 0 && <button type="button" onClick={() => clear(front)} className="font-label text-label-sm text-dark-primary hover:underline">Kosongkan</button>}
      </div>
      <div role="group" aria-label="Jenis sasaran" className="grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1">
        {TARGET_TYPES.map((t) => (
          <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)} className={cn("rounded-lg px-gutter-xs py-1.5 font-label text-label-sm transition-colors", type === t ? "bg-cyan-400/15 text-dark-primary" : "text-dark-on-surface-variant hover:bg-white/[0.04]")}>
            {TARGET_TYPE_LABEL[t]}
          </button>
        ))}
      </div>
      <ul className={cn("flex max-h-56 flex-col gap-0.5 overflow-y-auto", listClassName)}>
        {isPending && <li className="px-gutter-sm text-body-sm text-dark-on-surface-variant">Memuat…</li>}
        {targets.filter((t) => t.type === type).map((t) => (
          <li key={t.key}>
            <label className="flex cursor-pointer items-center gap-gutter-sm rounded-lg px-gutter-sm py-1.5 hover:bg-white/[0.04]">
              <input type="checkbox" checked={keys.has(t.key)} onChange={() => toggle(front, t)} className="h-4 w-4 shrink-0 accent-cyan-400" />
              <Icon name={t.type === "person" ? "person" : "corporate_fare"} className="shrink-0 text-[16px] text-dark-on-surface-variant" />
              <span className="min-w-0 truncate text-body-sm text-dark-on-surface" title={t.label}>{t.label}</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

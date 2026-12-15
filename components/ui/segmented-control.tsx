"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentOption<T extends string | number> {
  value: T;
  label: ReactNode;
}

const TONE = {
  cyan: "bg-cyan-400/15 text-cyan-100",
  red: "bg-red-500/15 text-red-100",
} as const;

/**
 * Pilihan tunggal berbentuk segmen (mis. 7/30/90 hari). Bisa digulir horizontal di layar sempit.
 * @example <SegmentedControl label="Periode KPI" value={days} onChange={setDays} options={[{ value: 7, label: "7 hari" }]} />
 */
export function SegmentedControl<T extends string | number>({
  label,
  value,
  onChange,
  options,
  tone = "cyan",
  className,
}: {
  /** Label aksesibel grup. */
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: readonly SegmentOption<T>[];
  tone?: keyof typeof TONE;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-lg border border-white/10 bg-black/20 p-1", className)}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("shrink-0 whitespace-nowrap rounded-md px-gutter-md py-1 font-label text-label-sm transition-colors", value === o.value ? TONE[tone] : "text-dark-on-surface-variant hover:text-dark-on-surface")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

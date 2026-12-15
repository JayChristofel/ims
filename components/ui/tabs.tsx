"use client";

import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: string;
}

/**
 * Tab bergaya pil. Panel konten dirender pemanggil dengan id `tabpanel-{id}` dan aria-labelledby `tab-{id}`.
 * Di ponsel tab mengisi lebar penuh dan berbagi rata.
 */
export function Tabs<T extends string>({ label, tabs, value, onChange, className }: { label: string; tabs: readonly TabItem<T>[]; value: T; onChange: (id: T) => void; className?: string }) {
  return (
    <div role="tablist" aria-label={label} className={cn("flex w-full gap-1 rounded-xl border border-white/10 bg-black/25 p-1 sm:w-fit", className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          id={`tab-${t.id}`}
          role="tab"
          type="button"
          aria-selected={value === t.id}
          aria-controls={`tabpanel-${t.id}`}
          onClick={() => onChange(t.id)}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-gutter-xs rounded-lg px-gutter-md py-2 text-center font-label text-label-lg transition-colors sm:flex-none sm:px-gutter-lg",
            value === t.id ? "bg-gradient-to-b from-cyan-400/20 to-cyan-400/5 text-cyan-100 shadow-[inset_0_0_0_1px_rgba(103,232,249,0.3)]" : "text-dark-on-surface-variant hover:text-dark-on-surface",
          )}
        >
          {t.icon && <Icon name={t.icon} className="shrink-0 text-[18px]" />}
          {t.label}
        </button>
      ))}
    </div>
  );
}

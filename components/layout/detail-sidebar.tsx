"use client";

import { useEffect, type ReactNode } from "react";
import { useUiStore } from "@/stores/ui-store";

/** Drawer detail (380px) yang slide-in dari kanan. Panel mengisi `children` mulai Phase 2. */
export function DetailSidebar({ title = "Detail", children }: { title?: string; children?: ReactNode }) {
  const open = useUiStore((s) => s.detailOpen);
  const close = useUiStore((s) => s.closeDetail);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open) return null;
  return (
    <aside
      role="complementary"
      aria-label={title}
      className="animate-drawer-enter fixed bottom-3 right-3 top-[76px] z-40 flex w-[400px] max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(180deg,rgba(21,29,46,0.96),rgba(8,12,20,0.97))] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl"
    >
      <header className="flex items-center justify-between gap-gutter-md border-b border-white/[0.07] px-gutter-xl py-gutter-lg">
        <div className="flex min-w-0 flex-col">
          <span className="eyebrow !text-dark-primary">Detail Entitas</span>
          <h2 className="truncate font-display text-[18px] font-semibold text-dark-on-surface">{title}</h2>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Tutup panel detail"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-dark-on-surface-variant hover:bg-white/10 hover:text-dark-on-surface"
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">close</span>
        </button>
      </header>
      <div className="flex-1 overflow-y-auto p-gutter-xl text-body-sm text-dark-on-surface-variant">{children}</div>
    </aside>
  );
}

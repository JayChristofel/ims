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
      className="animate-drawer-enter fixed bottom-0 right-0 top-14 z-40 flex w-[380px] max-w-full flex-col border-l border-dark-outline-variant bg-dark-surface-container"
    >
      <header className="flex items-center justify-between border-b border-dark-outline-variant px-gutter-lg py-gutter-md">
        <h2 className="font-title text-title-md text-dark-on-surface">{title}</h2>
        <button
          type="button"
          onClick={close}
          aria-label="Tutup panel detail"
          className="inline-flex h-9 w-9 items-center justify-center rounded border border-dark-outline-variant bg-dark-surface-container-high text-dark-on-surface hover:bg-dark-surface-container-highest"
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">close</span>
        </button>
      </header>
      <div className="flex-1 overflow-y-auto p-gutter-lg text-body-sm text-dark-on-surface-variant">{children}</div>
    </aside>
  );
}

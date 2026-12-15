"use client";

import { NotificationBell } from "@/components/layout/notification-bell";
import { signOut } from "@/app/(auth)/login/actions";
import { CLASSIFICATION_META, ROLE_LABEL, type CurrentUser } from "@/lib/domain";
import { useUiStore } from "@/stores/ui-store";

export function TopBar({ user }: { user: CurrentUser }) {
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const search = useUiStore((s) => s.search);
  const setSearch = useUiStore((s) => s.setSearch);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-gutter-lg border-b border-dark-outline-variant bg-dark-surface-container-low px-gutter-lg">
      <div className="flex items-center gap-gutter-md">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Ciutkan atau buka sidebar navigasi"
          className="inline-flex h-9 w-9 items-center justify-center rounded border border-dark-outline-variant bg-dark-surface-container-high text-dark-on-surface transition-colors duration-150 hover:bg-dark-surface-container-highest"
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">menu</span>
        </button>
        <div className="flex items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-headline-lg text-dark-primary" aria-hidden="true">shield_lock</span>
          <div className="flex items-baseline gap-gutter-sm">
            <span className="font-headline text-title-md tracking-wide text-dark-on-surface">LENSA</span>
            <span className="hidden font-mono text-mono-sm text-dark-on-surface-variant sm:inline">INTELIJEN TERPADU</span>
          </div>
        </div>
      </div>

      <div className="max-w-xl flex-1">
        <label className="relative flex w-full items-center">
          <span className="sr-only">Cari entri intelijen</span>
          <span className="material-symbols-outlined pointer-events-none absolute left-gutter-md text-headline-md text-dark-on-surface-variant" aria-hidden="true">search</span>
          <input
            type="search"
            value={search}
            maxLength={100}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul entri intelijen pada front aktif…"
            className="w-full rounded border border-dark-outline-variant bg-dark-surface-container py-gutter-xs pl-10 pr-gutter-md text-body-sm text-dark-on-surface placeholder:text-dark-outline focus:border-dark-primary focus:outline-none focus:ring-1 focus:ring-dark-primary"
          />
        </label>
      </div>

      <div className="flex items-center gap-gutter-sm border-l border-dark-outline-variant pl-gutter-md">
        <div className="hidden flex-col items-end lg:flex">
          <span className="font-label text-label-sm text-dark-on-surface">{user.fullName}</span>
          <span className="font-mono text-mono-sm tabular-nums text-dark-primary">
            {ROLE_LABEL[user.role]} • CLEARANCE LVL {CLASSIFICATION_META[user.clearance].level}
          </span>
        </div>
        <NotificationBell />
        <form action={signOut}>
          <button
            type="submit"
            title="Keluar sesi"
            aria-label="Keluar sesi"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-dark-outline-variant bg-dark-surface-container text-dark-on-surface-variant hover:text-dark-on-surface"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">logout</span>
          </button>
        </form>
      </div>
    </header>
  );
}

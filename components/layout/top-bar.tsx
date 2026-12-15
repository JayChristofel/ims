"use client";

import { forwardRef, useEffect, useRef, useState } from "react";
import { signOut } from "@/app/(auth)/login/actions";
import { NotificationBell } from "@/components/layout/notification-bell";
import { TeamClusterBadge } from "@/components/shared/badges";
import { IconButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { LensaMark } from "@/components/ui/logo";
import { useIsDesktop } from "@/lib/hooks/use-media-query";
import { CLASSIFICATION_META, ROLE_LABEL, type CurrentUser } from "@/lib/domain";
import { useUiStore } from "@/stores/ui-store";

const initials = (name: string) =>
  name
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w) && !w.endsWith("."))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "OP";

/** Kolom pencarian global (front aktif). Dipakai di topbar desktop dan baris pencarian ponsel. */
const SearchField = forwardRef<HTMLInputElement, { autoFocus?: boolean }>(function SearchField({ autoFocus }, ref) {
  const search = useUiStore((s) => s.search);
  const setSearch = useUiStore((s) => s.setSearch);
  return (
    <label className="group relative flex w-full items-center">
      <span className="sr-only">Cari entri intelijen</span>
      <Icon name="search" className="pointer-events-none absolute left-3 text-[20px] text-dark-on-surface-variant transition-colors group-focus-within:text-dark-primary" />
      <input
        ref={ref}
        type="search"
        value={search}
        maxLength={100}
        autoFocus={autoFocus}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Cari entitas, entri, atau judul pada front aktif…"
        className="h-10 w-full min-w-0 rounded-xl border border-white/10 bg-white/[0.035] pl-10 pr-12 text-body-md text-dark-on-surface transition-colors placeholder:text-dark-outline hover:border-white/20 focus:border-dark-primary/60 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-dark-primary/15"
      />
      <span className="kbd pointer-events-none absolute right-3 hidden md:inline-flex" aria-hidden="true">/</span>
    </label>
  );
});

export function TopBar({ user }: { user: CurrentUser }) {
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const navOpen = useUiStore((s) => s.mobileNavOpen);
  const setNavOpen = useUiStore((s) => s.setMobileNav);
  const isDesktop = useIsDesktop();
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // "/" memfokuskan pencarian (kecuali sedang mengetik di field lain).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === "/" && !(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable))) {
        e.preventDefault();
        if (searchRef.current?.offsetParent) searchRef.current.focus();
        else setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-gutter-sm border-b border-white/[0.06] bg-[#04060c]/75 px-gutter-md backdrop-blur-xl sm:gap-gutter-lg sm:px-gutter-lg print:hidden">
      <div className="flex min-w-0 items-center gap-gutter-sm sm:gap-gutter-md">
        {/* Desktop: ciutkan sidebar. Ponsel/tablet: buka-tutup laci navigasi. */}
        <IconButton
          icon={!isDesktop && navOpen ? "close" : "menu"}
          label={isDesktop ? "Ciutkan atau buka sidebar navigasi" : navOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
          aria-expanded={isDesktop ? undefined : navOpen}
          aria-controls="main-nav"
          onClick={() => (isDesktop ? toggleSidebar() : setNavOpen(!navOpen))}
        />
        <div className="flex items-center gap-gutter-sm">
          <LensaMark animated />
          <div className="flex flex-col leading-none">
            <span className="font-display text-[20px] font-bold tracking-[0.22em] text-dark-on-surface">LENSA</span>
            <span className="mt-1 hidden font-mono text-[9.5px] tracking-[0.2em] text-dark-on-surface-variant sm:block">INTELIJEN TERPADU</span>
          </div>
        </div>
      </div>

      <div className="hidden min-w-0 max-w-xl flex-1 md:block">
        <SearchField ref={searchRef} />
      </div>

      {/* Ponsel: pencarian sebagai baris tersendiri di bawah topbar. */}
      {searchOpen && (
        <div className="absolute inset-x-0 top-16 flex items-center gap-gutter-sm border-b border-white/[0.06] bg-[#04060c]/95 px-gutter-md py-gutter-sm backdrop-blur-xl md:hidden">
          <SearchField autoFocus />
          <IconButton icon="close" label="Tutup pencarian" onClick={() => setSearchOpen(false)} />
        </div>
      )}

      <div className="flex shrink-0 items-center gap-gutter-sm sm:gap-gutter-md">
        <IconButton icon="search" label="Cari" aria-expanded={searchOpen} onClick={() => setSearchOpen((v) => !v)} className="md:hidden" />
        <span className="hidden items-center gap-gutter-sm rounded-full border border-emerald-400/20 bg-emerald-500/[0.07] px-3 py-1 font-mono text-[10.5px] tracking-[0.14em] text-emerald-200 xl:inline-flex">
          <span className="pulse-dot" aria-hidden="true" /> OPS AKTIF
        </span>
        <NotificationBell />
        <div className="flex items-center gap-gutter-sm border-l border-white/[0.07] pl-gutter-sm sm:pl-gutter-md">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 font-display text-[13px] font-bold text-white ring-2 ring-white/10" aria-hidden="true">
            {initials(user.fullName)}
          </span>
          <div className="hidden flex-col lg:flex">
            <span className="max-w-48 truncate font-label text-label-lg text-dark-on-surface">{user.fullName}</span>
            <span className="flex items-center gap-1.5 font-mono text-[10.5px] tracking-wide text-dark-primary">
              {ROLE_LABEL[user.role].toUpperCase()} · LVL {CLASSIFICATION_META[user.clearance].level}
              <TeamClusterBadge cluster={user.teamCluster} compact className="!px-1.5 !py-0 !text-[9.5px]" />
            </span>
          </div>
          <form action={signOut}>
            <button
              type="submit"
              title="Keluar sesi"
              aria-label="Keluar sesi"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-dark-on-surface-variant transition-colors hover:bg-red-500/10 hover:text-red-200"
            >
              <Icon name="logout" className="text-[20px]" />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

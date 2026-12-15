"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PANELS, PANEL_META, SOURCES, SOURCE_COLOR, SOURCE_META, type CurrentUser } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  const fmt = (tz: string) =>
    now ? new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: tz }).format(now).replace(".", ":") : "--:--";
  const date = now ? new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "2-digit", month: "short", timeZone: "Asia/Jakarta" }).format(now) : "—";
  return (
    <div className="surface flex flex-col gap-gutter-sm p-gutter-md">
      <div className="flex items-center justify-between">
        <span className="eyebrow">Waktu Operasi</span>
        <span className="font-mono text-[10.5px] text-dark-on-surface-variant">{date}</span>
      </div>
      <div className="grid grid-cols-2 gap-gutter-sm">
        {[
          { l: "WIB", tz: "Asia/Jakarta" },
          { l: "UTC", tz: "UTC" },
        ].map((c) => (
          <div key={c.l} className="flex flex-col rounded-lg bg-black/25 px-gutter-sm py-gutter-xs">
            <span className="font-mono text-[10px] tracking-[0.16em] text-dark-on-surface-variant">{c.l}</span>
            <span className="font-display text-[20px] font-semibold tabular-nums text-dark-on-surface">{fmt(c.tz)}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-gutter-sm font-mono text-[10.5px] tracking-[0.12em] text-emerald-300">
        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">encrypted</span> KANAL TERENKRIPSI
      </div>
    </div>
  );
}

function NavItem({ href, icon, label, active, collapsed, index }: { href: string; icon: string; label: string; active: boolean; collapsed: boolean; index?: string }) {
  return (
    <Link
      href={href}
      title={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-gutter-md rounded-xl px-gutter-sm py-[7px] font-label text-label-lg transition-all duration-150",
        active
          ? "bg-gradient-to-r from-cyan-400/[0.16] to-transparent text-dark-on-surface shadow-[inset_0_0_0_1px_rgba(103,232,249,0.18)]"
          : "text-dark-on-surface-variant hover:bg-white/[0.04] hover:text-dark-on-surface",
        collapsed && "justify-center",
      )}
    >
      {active && <span className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-dark-primary shadow-[0_0_12px_#22d3ee]" aria-hidden="true" />}
      <span
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors",
          active ? "border-cyan-300/30 bg-cyan-400/15 text-dark-primary" : "border-white/[0.06] bg-white/[0.02] group-hover:text-dark-primary",
        )}
        aria-hidden="true"
      >
        <span className="material-symbols-outlined text-[19px]">{icon}</span>
      </span>
      {!collapsed && (
        <>
          <span className="truncate">{label}</span>
          {index && <span className="ml-auto font-mono text-[10px] text-dark-outline">{index}</span>}
        </>
      )}
    </Link>
  );
}

export function Sidebar({ user }: { user: CurrentUser }) {
  const pathname = usePathname();
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const activeFront = useUiStore((s) => s.activeFront);
  const sources = useUiStore((s) => s.sources);
  const toggleSource = useUiStore((s) => s.toggleSource);
  const resetSources = useUiStore((s) => s.resetSources);

  return (
    <aside
      aria-label="Navigasi utama"
      className={cn(
        "sticky top-16 flex h-[calc(100vh-4rem)] shrink-0 print:hidden flex-col gap-gutter-lg overflow-y-auto border-r border-white/[0.06] bg-[#05080f]/60 px-gutter-md py-gutter-lg backdrop-blur-xl transition-[width] duration-200",
        collapsed ? "w-[76px]" : "w-[264px]",
      )}
    >
      <div className="flex flex-col gap-gutter-xs">
        {!collapsed && <span className="eyebrow px-gutter-sm pb-gutter-xs">Komando</span>}
        <nav aria-label="Panel Utama" className="flex flex-col gap-1">
          <NavItem href="/" icon="space_dashboard" label="Overview Ringkasan" active={pathname === "/"} collapsed={collapsed} />
          {PANELS.map((p, i) => (
            <NavItem
              key={p}
              href={`/dashboard/${p}/${activeFront}`}
              icon={PANEL_META[p].icon}
              label={PANEL_META[p].short}
              index={`0${i + 1}`}
              active={pathname.startsWith(`/dashboard/${p}/`)}
              collapsed={collapsed}
            />
          ))}
          {user.role !== "field_operator" && (
            <NavItem href="/dashboard/bangsit" icon="dashboard_customize" label="Bangsit" active={pathname === "/dashboard/bangsit"} collapsed={collapsed} />
          )}
        </nav>
      </div>

      {!collapsed && (
        <fieldset className="flex flex-col gap-gutter-sm">
          <legend className="sr-only">Filter sumber input</legend>
          <div className="flex items-center justify-between px-gutter-sm">
            <span className="eyebrow">Sumber Input · {sources.length}/6</span>
            <button type="button" onClick={resetSources} className="font-label text-label-sm text-dark-primary hover:underline">Semua</button>
          </div>
          <div className="flex flex-col gap-1">
            {SOURCES.map((s) => {
              const on = sources.includes(s);
              return (
                <label key={s} className={cn("flex cursor-pointer items-center gap-gutter-sm rounded-lg px-gutter-sm py-1.5 transition-colors hover:bg-white/[0.04]", !on && "opacity-50")}>
                  <input type="checkbox" checked={on} onChange={() => toggleSource(s)} className="peer sr-only" />
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: SOURCE_COLOR[s], boxShadow: on ? `0 0 10px ${SOURCE_COLOR[s]}` : undefined }} aria-hidden="true" />
                  <span className="flex-1 text-body-sm text-dark-on-surface">{SOURCE_META[s].label}</span>
                  {/* Saklar visual; checkbox asli tetap fokus-able (sr-only) dan ring fokus tampil lewat peer. */}
                  <span className="relative h-4 w-7 rounded-full bg-white/10 transition-colors peer-checked:bg-cyan-400/40 peer-focus-visible:ring-2 peer-focus-visible:ring-dark-primary" aria-hidden="true">
                    <span className={cn("absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all", on ? "left-3.5" : "left-0.5 bg-white/60")} />
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {user.role === "super_admin" && (
        <div className="flex flex-col gap-1">
          {!collapsed && <span className="eyebrow px-gutter-sm pb-gutter-xs">Administrasi</span>}
          <NavItem href="/dashboard/admin/users" icon="manage_accounts" label="Manajemen User" active={pathname === "/dashboard/admin/users"} collapsed={collapsed} />
          <NavItem href="/dashboard/admin/audit" icon="receipt_long" label="Audit Log Viewer" active={pathname === "/dashboard/admin/audit"} collapsed={collapsed} />
        </div>
      )}

      {!collapsed && <div className="mt-auto"><Clock /></div>}
    </aside>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PANELS, PANEL_META, SOURCES, SOURCE_META, type CurrentUser } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

const navBase = "flex items-center gap-gutter-md rounded px-gutter-sm py-gutter-sm font-label text-label-lg transition-colors duration-150";
const navIdle = "text-dark-on-surface-variant hover:bg-dark-surface-container hover:text-dark-on-surface";
const navActive = "border border-dark-outline-variant bg-dark-surface-container-high text-dark-primary";

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  if (!now) return <span className="font-mono text-mono-sm text-dark-on-surface-variant">WIB --:-- • UTC --:--</span>;
  const fmt = (tz: string) =>
    new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: tz }).format(now).replace(".", ":");
  return (
    <span className="font-mono text-mono-sm tabular-nums text-dark-on-surface-variant">
      WIB {fmt("Asia/Jakarta")} • UTC {fmt("UTC")}
    </span>
  );
}

export function Sidebar({ user }: { user: CurrentUser }) {
  const pathname = usePathname();
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const activeFront = useUiStore((s) => s.activeFront);
  const sources = useUiStore((s) => s.sources);
  const toggleSource = useUiStore((s) => s.toggleSource);
  const resetSources = useUiStore((s) => s.resetSources);
  const label = collapsed ? "hidden" : "";

  return (
    <aside
      aria-label="Navigasi utama"
      className={cn(
        "flex shrink-0 flex-col justify-between gap-gutter-lg border-r border-dark-outline-variant bg-dark-surface-container-low p-gutter-md transition-[width] duration-150",
        collapsed ? "w-16" : "w-64",
      )}
    >
      <div className="flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <span className={cn("px-gutter-sm font-mono text-mono-sm uppercase text-dark-on-surface-variant", label)}>Navigasi Panel</span>
          <nav aria-label="Panel Utama" className="flex flex-col gap-gutter-xs">
            <Link href="/dashboard" title="Overview Ringkasan" aria-current={pathname === "/dashboard" ? "page" : undefined} className={cn(navBase, pathname === "/dashboard" ? navActive : navIdle)}>
              <span className="material-symbols-outlined shrink-0 text-headline-md" aria-hidden="true">dashboard</span>
              <span className={label}>Overview Ringkasan</span>
            </Link>
            {PANELS.map((p) => {
              const active = pathname.startsWith(`/dashboard/${p}/`);
              return (
                <Link key={p} href={`/dashboard/${p}/${activeFront}`} title={PANEL_META[p].label} aria-current={active ? "page" : undefined} className={cn(navBase, active ? navActive : navIdle)}>
                  <span className="material-symbols-outlined shrink-0 text-headline-md" aria-hidden="true">{PANEL_META[p].icon}</span>
                  <span className={label}>{PANEL_META[p].label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <fieldset className={cn("flex flex-col gap-gutter-sm border-t border-dark-outline-variant pt-gutter-md", label)}>
          <legend className="sr-only">Filter sumber input</legend>
          <div className="flex items-center justify-between px-gutter-sm">
            <span className="font-mono text-mono-sm uppercase text-dark-on-surface-variant">6 Sumber Input</span>
            <button type="button" onClick={resetSources} className="font-label text-label-sm text-dark-primary hover:underline">Semua</button>
          </div>
          <div className="flex flex-col gap-gutter-xs px-gutter-sm">
            {SOURCES.map((s) => (
              <label key={s} className="flex cursor-pointer items-center gap-gutter-sm py-gutter-xs">
                <input
                  type="checkbox"
                  checked={sources.includes(s)}
                  onChange={() => toggleSource(s)}
                  className="rounded border-dark-outline bg-dark-surface-container text-dark-primary focus:ring-dark-primary"
                />
                <span className="text-body-sm text-dark-on-surface">{SOURCE_META[s].label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {user.role === "super_admin" && (
          <div className={cn("flex flex-col gap-gutter-xs border-t border-dark-outline-variant pt-gutter-md", label)}>
            <span className="px-gutter-sm font-mono text-mono-sm uppercase text-dark-on-surface-variant">Administrasi</span>
            {[
              { href: "/dashboard/admin/users", icon: "manage_accounts", text: "Manajemen User" },
              { href: "/dashboard/admin/audit", icon: "receipt_long", text: "Audit Log Viewer" },
            ].map((l) => (
              <Link key={l.href} href={l.href} aria-current={pathname === l.href ? "page" : undefined} className={cn("flex items-center gap-gutter-md rounded px-gutter-sm py-gutter-xs text-body-sm", pathname === l.href ? navActive : navIdle)}>
                <span className="material-symbols-outlined shrink-0 text-title-md" aria-hidden="true">{l.icon}</span>
                <span>{l.text}</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className={cn("border-t border-dark-outline-variant px-gutter-sm pt-gutter-md", label)}>
        <Clock />
      </div>
    </aside>
  );
}

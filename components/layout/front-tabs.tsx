"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FRONTS, FRONT_META, isPanel } from "@/lib/domain";
import { useFrontCounts } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import type { CurrentUser } from "@/lib/domain";

export function FrontTabs({ user }: { user: CurrentUser }) {
  const pathname = usePathname();
  const activeFront = useUiStore((s) => s.activeFront);
  const setFront = useUiStore((s) => s.setFront);
  const { data: counts } = useFrontCounts();

  // Pada halaman panel, tab pindah front dengan mempertahankan panel yang sedang dibuka.
  const panel = pathname.split("/")[2];
  const hrefFor = (front: string) => (panel && isPanel(panel) ? `/dashboard/${panel}/${front}` : "/dashboard");

  const canSee = (front: (typeof FRONTS)[number]) =>
    user.role === "super_admin" || user.role === "commander" || user.frontAccess.includes(front);

  return (
    <nav aria-label="Kategori Front" className="flex items-center justify-between gap-gutter-md border-b border-dark-outline-variant bg-dark-surface-container-low px-gutter-lg">
      <div role="tablist" aria-label="Pilih Front Operasional" className="flex items-center gap-gutter-sm">
        {FRONTS.map((f) => {
          const selected = activeFront === f;
          const disabled = !canSee(f);
          const n = counts?.[f];
          return (
            <Link
              key={f}
              role="tab"
              aria-selected={selected}
              aria-disabled={disabled}
              tabIndex={disabled ? -1 : 0}
              href={disabled ? "#" : hrefFor(f)}
              onClick={(e) => {
                if (disabled) return e.preventDefault();
                setFront(f);
              }}
              className={cn(
                "inline-flex items-center gap-gutter-sm border-b-2 px-gutter-lg py-gutter-md font-label text-label-lg transition-colors duration-150",
                selected ? cn(FRONT_META[f].border, "text-dark-on-surface") : "border-transparent text-dark-on-surface-variant hover:text-dark-on-surface",
                disabled && "cursor-not-allowed opacity-40 hover:text-dark-on-surface-variant",
              )}
            >
              <span className={cn("h-2.5 w-2.5 rounded-full", FRONT_META[f].dot)} aria-hidden="true" />
              <span>{FRONT_META[f].label}</span>
              {n ? (
                <span title="Entri baru 24 jam terakhir" className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-dark-surface-container-highest px-gutter-xs font-mono text-mono-sm tabular-nums text-dark-on-surface">
                  {n}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>

      <div className="hidden items-center gap-gutter-sm sm:flex">
        <span className="font-mono text-mono-sm text-dark-on-surface-variant">HAK AKSES:</span>
        <span className="font-mono text-mono-sm text-dark-on-surface">
          {user.frontAccess.length > 0 || user.role === "super_admin" || user.role === "commander"
            ? user.role === "super_admin" || user.role === "commander"
              ? "SEMUA FRONT"
              : user.frontAccess.map((f) => f.toUpperCase()).join(" • ")
            : "BELUM DITUGASKAN"}
        </span>
      </div>
    </nav>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { FRONTS, FRONT_META, isPanel, type CurrentUser, type Front } from "@/lib/domain";
import { useFrontCounts } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

const GLOW: Record<Front, string> = {
  politik: "from-violet-500/25 to-violet-500/5 text-violet-100 shadow-[inset_0_0_0_1px_rgba(167,139,250,0.45),0_0_24px_-6px_rgba(139,92,246,0.7)]",
  bersenjata: "from-red-500/25 to-red-500/5 text-red-100 shadow-[inset_0_0_0_1px_rgba(248,113,113,0.45),0_0_24px_-6px_rgba(239,68,68,0.7)]",
  clandestine: "from-amber-500/25 to-amber-500/5 text-amber-100 shadow-[inset_0_0_0_1px_rgba(251,191,36,0.45),0_0_24px_-6px_rgba(245,158,11,0.7)]",
};

export function FrontTabs({ user }: { user: CurrentUser }) {
  const pathname = usePathname();
  const activeFront = useUiStore((s) => s.activeFront);
  const setFront = useUiStore((s) => s.setFront);
  const { data: counts } = useFrontCounts();

  // Pada halaman panel, tab pindah front dengan mempertahankan panel yang sedang dibuka.
  const panel = pathname.split("/")[2];
  const hrefFor = (front: string) => (panel && isPanel(panel) ? `/dashboard/${panel}/${front}` : panel === "compare" ? pathname : "/");
  const all = user.allFronts;
  const canSee = (front: Front) => all || user.frontAccess.includes(front);

  // Halaman administrasi (Manajemen User, Audit Log) tidak terikat front.
  if (pathname.startsWith("/dashboard/admin")) return null;

  return (
    <nav aria-label="Kategori Front" className="flex flex-wrap items-center justify-between gap-gutter-md">
      <div role="tablist" aria-label="Pilih Front Operasional" className="no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-white/[0.07] bg-black/30 p-1 backdrop-blur">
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
                "inline-flex shrink-0 items-center gap-gutter-sm whitespace-nowrap rounded-xl px-gutter-md py-2 font-label text-label-lg transition-all duration-200 sm:px-gutter-lg",
                selected ? cn("bg-gradient-to-b", GLOW[f]) : "text-dark-on-surface-variant hover:bg-white/[0.04] hover:text-dark-on-surface",
                disabled && "cursor-not-allowed opacity-35 hover:bg-transparent",
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", FRONT_META[f].dot, selected && "shadow-[0_0_10px_currentColor]")} aria-hidden="true" />
              <span>{FRONT_META[f].label}</span>
              {disabled ? (
                <Icon name="lock" className="text-[16px]" />
              ) : n ? (
                <span title="Entri baru 24 jam terakhir" className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[10.5px] tabular-nums", selected ? "bg-white/15 text-white" : "bg-white/[0.06] text-dark-on-surface-variant")}>
                  {n}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>

      <div className="hidden items-center gap-gutter-sm rounded-full border border-white/[0.07] bg-white/[0.02] px-3 py-1.5 sm:flex">
        <Icon name="verified_user" className="text-[16px] text-dark-primary" />
        <span className="font-mono text-[10.5px] tracking-[0.14em] text-dark-on-surface-variant">HAK AKSES</span>
        <span className="font-mono text-[10.5px] tracking-[0.1em] text-dark-on-surface">
          {all ? "SEMUA FRONT" : user.frontAccess.length > 0 ? user.frontAccess.map((f) => f.toUpperCase()).join(" · ") : "BELUM DITUGASKAN"}
        </span>
      </div>
    </nav>
  );
}

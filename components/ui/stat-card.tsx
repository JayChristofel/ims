import Link from "next/link";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/shared/skeleton";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("id-ID");

export interface StatCardProps {
  title: string;
  icon: string;
  value: number | null | undefined;
  note?: ReactNode;
  /** Gradien Tailwind untuk ikon & cahaya, mis. "from-cyan-400 to-sky-500". */
  tone: string;
  /** Warna garis bawah (hex). */
  accent: string;
  warn?: boolean;
  loading?: boolean;
  /** Bila diisi, kartu menjadi tautan ke modul terkait. */
  href?: string;
  /** Teks kecil di atas judul, mis. "Modul 01". */
  kicker?: string;
  delay?: number;
}

/** Kartu statistik ringkas (angka besar + catatan), dipakai di Dashboard. */
export function StatCard({ title, icon, value, note, tone, accent, warn, loading, href, kicker, delay = 0 }: StatCardProps) {
  const body = (
    <>
      <div className={cn("pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br opacity-[0.13] blur-2xl transition-opacity group-hover:opacity-25", tone)} aria-hidden="true" />
      <header className="flex items-start justify-between gap-gutter-sm">
        <span className="flex min-w-0 flex-col">
          {kicker && <span className="font-mono text-[9.5px] tracking-[0.16em] text-dark-outline">{kicker}</span>}
          <h2 className="eyebrow">{title}</h2>
        </span>
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-[#04060c] shadow-lg sm:h-9 sm:w-9", tone)} aria-hidden="true">
          <Icon name={icon} className="text-[18px] sm:text-[20px]" />
        </span>
      </header>
      {loading ? <Skeleton className="mt-gutter-md h-10 w-20" /> : <p className="mt-gutter-sm font-display text-[32px] font-semibold leading-none tabular-nums text-dark-on-surface sm:text-[36px]">{nf.format(value ?? 0)}</p>}
      <p className={cn("mt-gutter-md flex items-start gap-gutter-xs text-body-sm", warn ? "text-amber-300" : "text-dark-on-surface-variant")}>
        {warn && <Icon name="priority_high" className="mt-0.5 shrink-0 text-[15px]" />}
        <span className="min-w-0">{loading ? "Memuat…" : note}</span>
      </p>
      {href && <Icon name="arrow_forward" className="absolute bottom-gutter-md right-gutter-md text-[18px] text-dark-outline opacity-0 transition-all group-hover:translate-x-0.5 group-hover:text-dark-primary group-hover:opacity-100" />}
      <div className="absolute inset-x-0 bottom-0 h-[2px] opacity-70" style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} aria-hidden="true" />
    </>
  );
  const cls = "surface surface-interactive animate-fade-up group relative flex min-w-0 flex-col overflow-hidden p-gutter-lg";
  return href ? (
    <Link href={href} className={cls} style={{ animationDelay: `${delay}ms` }}>{body}</Link>
  ) : (
    <article className={cls} style={{ animationDelay: `${delay}ms` }}>{body}</article>
  );
}

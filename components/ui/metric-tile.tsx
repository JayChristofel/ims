import Link from "next/link";
import type { ReactNode } from "react";
import { DeltaPill, Sparkline } from "@/components/charts/charts";
import { Skeleton } from "@/components/shared/skeleton";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("id-ID");

export interface MetricTileProps {
  label: string;
  icon: string;
  /** Warna aksen (hex) untuk ikon, sparkline, dan garis bawah. */
  hex: string;
  value: number | string | null | undefined;
  /** Teks kecil setelah angka, mis. "/ 5" atau "%". */
  suffix?: string;
  /** Perubahan terhadap periode pembanding; `undefined` = tidak ditampilkan. */
  delta?: number | null;
  deltaUnit?: string;
  deltaLabel?: string;
  /** false bila kenaikan berarti memburuk (mis. jumlah aksi gangguan). */
  goodWhenUp?: boolean;
  hint?: ReactNode;
  spark?: number[];
  sparkLabels?: string[];
  /** Tandai indikator yang perlu perhatian. */
  warn?: boolean;
  loading?: boolean;
  error?: boolean;
  href?: string;
}

/**
 * Indikator ringkas untuk baris "sekilas" di Dashboard: label, angka, delta, dan sparkline opsional.
 * Lebih padat daripada `StatCard`, sehingga 8 indikator muat dalam dua baris di desktop.
 */
export function MetricTile({ label, icon, hex, value, suffix, delta, deltaUnit, deltaLabel = "vs periode lalu", goodWhenUp = true, hint, spark, sparkLabels, warn, loading, error, href }: MetricTileProps) {
  const body = (
    <>
      <header className="flex items-start gap-gutter-sm">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border" style={{ borderColor: `${hex}55`, background: `${hex}1a`, color: hex }} aria-hidden="true">
          <Icon name={icon} className="text-[16px]" />
        </span>
        <h3 className="min-w-0 flex-1 pt-0.5 font-label text-[11.5px] font-semibold uppercase leading-tight tracking-[0.08em] text-dark-on-surface-variant">{label}</h3>
        {warn && !loading && <span className="mt-1 h-2 w-2 shrink-0 animate-pulse rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24]" title="Perlu perhatian" aria-label="Perlu perhatian" />}
      </header>
      <div className="flex items-end justify-between gap-gutter-sm">
        {loading ? <Skeleton className="h-8 w-16" /> : (
          <p className="font-display text-[26px] font-semibold leading-none tabular-nums text-dark-on-surface sm:text-[28px]">
            {error || value === null || value === undefined ? "—" : typeof value === "number" ? nf.format(value) : value}
            {suffix && !error && value !== null && value !== undefined && <span className="ml-1 text-[13px] font-medium text-dark-on-surface-variant">{suffix}</span>}
          </p>
        )}
        {!loading && !error && spark && spark.length > 1 && <Sparkline values={spark} labels={sparkLabels} name={label} hex={hex} className="h-7 w-16 shrink sm:w-20" />}
      </div>
      <div className="flex min-h-[18px] flex-col gap-0.5">
        {!loading && !error && delta !== undefined && (
          <span className="flex flex-wrap items-center gap-x-1">
            <DeltaPill delta={delta} goodWhenUp={goodWhenUp} label="" unit={deltaUnit} />
            {/* Label pembanding disembunyikan di ponsel supaya delta tidak terpotong dua baris. */}
            <span className="hidden font-mono text-[10.5px] text-dark-on-surface-variant sm:inline">{deltaLabel}</span>
          </span>
        )}
        <p className="line-clamp-2 text-[11.5px] leading-snug text-dark-on-surface-variant">{error ? "Gagal memuat" : loading ? "Memuat…" : hint}</p>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[2px] opacity-60" style={{ background: `linear-gradient(90deg, transparent, ${hex}, transparent)` }} aria-hidden="true" />
    </>
  );
  const cls = "surface animate-fade-up group relative flex min-w-0 flex-col gap-gutter-sm overflow-hidden p-gutter-md";
  return href ? <Link href={href} className={cn(cls, "surface-interactive")}>{body}</Link> : <article className={cls}>{body}</article>;
}

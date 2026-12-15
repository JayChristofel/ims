"use client";

/**
 * Grafik SVG ringan untuk KPI, Aksi Gangguan Keamanan, dan Bangsit (rev 1.2) — tanpa library chart.
 * Setiap grafik punya ringkasan aria-label, <title> per elemen (tooltip native), angka di ujung bar,
 * sehingga informasi tidak bergantung pada warna saja.
 */
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("id-ID");
const MONTH = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const monthLabel = (ym: string, withYear = true) => {
  const [y, m] = ym.split("-");
  return withYear ? `${MONTH[Number(m) - 1]} ${y.slice(2)}` : MONTH[Number(m) - 1];
};

function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / (p / 2)) * (p / 2);
}

export interface Series { key: string; label: string; hex: string; values: number[]; dashed?: boolean }

/** Grafik garis multi-seri (mis. tren aksi per bulan + pembanding tahun lalu). Titik dapat diklik untuk memfilter. */
export function TrendChart({ labels, series, height = 220, selected = null, onPick, ariaLabel }: { labels: string[]; series: Series[]; height?: number; selected?: number | null; onPick?: (i: number) => void; ariaLabel: string }) {
  const W = 640, H = height, L = 34, R = 12, T = 14, B = 26;
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const n = Math.max(labels.length, 1);
  const x = (i: number) => L + (n === 1 ? (W - L - R) / 2 : (i / (n - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const ticks = [0, max / 2, max];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={ariaLabel}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.06)" strokeDasharray={t === 0 ? undefined : "3 4"} />
          <text x={L - 6} y={y(t) + 3} textAnchor="end" fontSize="9.5" fill="#64748b">{nf.format(Math.round(t))}</text>
        </g>
      ))}
      {labels.map((l, i) => (n <= 14 || i % 2 === 0) && (
        <text key={l} x={x(i)} y={H - 8} textAnchor="middle" fontSize="9.5" fill={selected === i ? "#e2e8f0" : "#64748b"} fontWeight={selected === i ? 600 : 400}>{l}</text>
      ))}
      {selected !== null && <rect x={x(selected) - (W - L - R) / n / 2} y={T} width={(W - L - R) / n} height={H - T - B} fill="rgba(103,232,249,0.06)" />}
      {series.map((s) => {
        const d = s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
        return (
          <g key={s.key}>
            {!s.dashed && <path d={`${d} L${x(s.values.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={s.hex} opacity="0.08" />}
            <path d={d} fill="none" stroke={s.hex} strokeWidth={s.dashed ? 1.6 : 2.4} strokeDasharray={s.dashed ? "5 4" : undefined} strokeLinejoin="round" opacity={s.dashed ? 0.75 : 1} style={s.dashed ? undefined : { filter: `drop-shadow(0 0 5px ${s.hex}88)` }} />
            {s.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r={s.dashed ? 2.2 : 3.2} fill={s.dashed ? "#0a0f19" : s.hex} stroke={s.hex} strokeWidth="1.5">
                <title>{`${s.label} · ${labels[i]}: ${nf.format(v)}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
      {onPick && labels.map((l, i) => (
        <rect key={`hit-${l}`} x={x(i) - (W - L - R) / n / 2} y={T} width={(W - L - R) / n} height={H - T - B} fill="transparent" className="cursor-pointer" onClick={() => onPick(i)}>
          <title>{`${l} — klik untuk memfilter`}</title>
        </rect>
      ))}
    </svg>
  );
}

/** Batang bertumpuk per kategori waktu (mis. korban pendatang/OAP/aparat per bulan). */
export function StackedBars({ labels, stacks, height = 220, selected = null, onPick, ariaLabel }: { labels: string[]; stacks: Series[]; height?: number; selected?: number | null; onPick?: (i: number) => void; ariaLabel: string }) {
  const W = 640, H = height, L = 34, R = 12, T = 14, B = 26;
  const totals = labels.map((_, i) => stacks.reduce((a, s) => a + (s.values[i] ?? 0), 0));
  const max = niceMax(Math.max(1, ...totals));
  const n = Math.max(labels.length, 1);
  const slot = (W - L - R) / n, bw = Math.min(28, slot * 0.62);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={ariaLabel}>
      {[0, max / 2, max].map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.06)" strokeDasharray={t === 0 ? undefined : "3 4"} />
          <text x={L - 6} y={y(t) + 3} textAnchor="end" fontSize="9.5" fill="#64748b">{nf.format(Math.round(t))}</text>
        </g>
      ))}
      {labels.map((l, i) => {
        let acc = 0;
        const cx = L + slot * i + slot / 2;
        const dim = selected !== null && selected !== i;
        return (
          <g key={l} opacity={dim ? 0.35 : 1} className={onPick ? "cursor-pointer" : undefined} onClick={onPick ? () => onPick(i) : undefined}>
            <rect x={L + slot * i} y={T} width={slot} height={H - T - B} fill="transparent" />
            {stacks.map((s) => {
              const v = s.values[i] ?? 0;
              if (!v) return null;
              const y0 = y(acc + v), h = y(acc) - y(acc + v);
              acc += v;
              return (
                <rect key={s.key} x={cx - bw / 2} y={y0} width={bw} height={Math.max(h - 1, 1)} rx="2" fill={s.hex}>
                  <title>{`${l} · ${s.label}: ${nf.format(v)}`}</title>
                </rect>
              );
            })}
            {totals[i] > 0 && <text x={cx} y={y(totals[i]) - 4} textAnchor="middle" fontSize="9" fill="#cbd5e1">{totals[i]}</text>}
            {(n <= 14 || i % 2 === 0) && <text x={cx} y={H - 8} textAnchor="middle" fontSize="9.5" fill={selected === i ? "#e2e8f0" : "#64748b"}>{l}</text>}
          </g>
        );
      })}
    </svg>
  );
}

/** Batang horizontal berperingkat (mis. sebaran wilayah top-N). Item teratas disorot. */
export function RankedBars({ items, selected = null, onPick, highlightTop = true, unit = "", ariaLabel }: { items: { label: string; value: number; sub?: string }[]; selected?: string | null; onPick?: (label: string) => void; highlightTop?: boolean; unit?: string; ariaLabel: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="flex flex-col gap-gutter-sm" aria-label={ariaLabel}>
      {items.map((it, i) => {
        const top = highlightTop && i === 0;
        const on = selected === it.label;
        const Tag = onPick ? "button" : "div";
        return (
          <li key={it.label}>
            <Tag
              {...(onPick ? { type: "button" as const, onClick: () => onPick(it.label), "aria-pressed": on } : {})}
              className={cn("grid w-full grid-cols-[minmax(0,120px)_1fr_auto] items-center gap-gutter-md rounded-lg px-gutter-xs py-1 text-left", onPick && "transition-colors hover:bg-white/[0.04]", on && "bg-white/[0.06] ring-1 ring-cyan-300/30")}
            >
              <span className="truncate text-body-sm text-dark-on-surface">{it.label}</span>
              <span className="h-5 overflow-hidden rounded-md bg-white/[0.04]">
                <span
                  className="block h-full rounded-md transition-[width] duration-700"
                  style={{ width: `${(it.value / max) * 100}%`, background: top ? "linear-gradient(90deg,#7f1d1d,#ef4444)" : "linear-gradient(90deg,#78350f,#f59e0b)", boxShadow: top ? "0 0 14px -2px #ef4444" : undefined }}
                />
              </span>
              <span className={cn("min-w-[64px] text-right font-mono text-mono-sm tabular-nums", top ? "text-red-300" : "text-dark-on-surface")}>
                {nf.format(it.value)}{unit}
                {it.sub && <span className="block text-[10px] text-dark-on-surface-variant">{it.sub}</span>}
              </span>
            </Tag>
          </li>
        );
      })}
    </ul>
  );
}

/** Garis mini tanpa sumbu (tren harian KPI). */
export function Sparkline({ values, hex, className }: { values: number[]; hex: string; className?: string }) {
  const W = 120, H = 32;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${((i / Math.max(values.length - 1, 1)) * W).toFixed(1)},${(H - 2 - (v / max) * (H - 4)).toFixed(1)}`);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn("h-8 w-28", className)} aria-hidden="true" preserveAspectRatio="none">
      <polyline points={`0,${H} ${pts.join(" ")} ${W},${H}`} fill={hex} opacity="0.12" />
      <polyline points={pts.join(" ")} fill="none" stroke={hex} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** Indikator perubahan terhadap periode sebelumnya. `goodWhenUp` menentukan warna. */
export function DeltaPill({ delta, goodWhenUp = true, label = "vs periode lalu" }: { delta: number | null; goodWhenUp?: boolean; label?: string }) {
  if (delta === null) return <span className="font-mono text-[10.5px] text-dark-on-surface-variant">— {label}</span>;
  const up = delta > 0, flat = delta === 0;
  const good = flat ? null : up === goodWhenUp;
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-mono text-[10.5px] tabular-nums", good === null ? "text-dark-on-surface-variant" : good ? "text-emerald-300" : "text-red-300")}>
      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">{flat ? "trending_flat" : up ? "trending_up" : "trending_down"}</span>
      {up ? "+" : ""}{nf.format(delta)}% <span className="text-dark-on-surface-variant">{label}</span>
    </span>
  );
}

/** Kartu KPI dengan angka besar, delta, dan sparkline. */
export function KpiCard({ title, icon, value, suffix, delta, goodWhenUp = true, note, hex, spark, className }: { title: string; icon: string; value: number | string | null; suffix?: string; delta?: number | null; goodWhenUp?: boolean; note?: string; hex: string; spark?: number[]; className?: string }) {
  return (
    <article className={cn("surface relative flex flex-col gap-gutter-sm overflow-hidden p-gutter-lg", className)}>
      <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-[0.16] blur-2xl" style={{ background: hex }} aria-hidden="true" />
      <header className="flex items-center justify-between gap-gutter-sm">
        <h3 className="eyebrow">{title}</h3>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border" style={{ borderColor: `${hex}55`, background: `${hex}1f`, color: hex }} aria-hidden="true">
          <span className="material-symbols-outlined text-[18px]">{icon}</span>
        </span>
      </header>
      <div className="flex items-end justify-between gap-gutter-sm">
        <p className="font-display text-[34px] font-semibold leading-none tabular-nums text-dark-on-surface">
          {value === null ? "—" : typeof value === "number" ? nf.format(value) : value}
          {suffix && value !== null && <span className="ml-1 text-[16px] text-dark-on-surface-variant">{suffix}</span>}
        </p>
        {spark && spark.length > 1 && <Sparkline values={spark} hex={hex} />}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
        {delta !== undefined && <DeltaPill delta={delta} goodWhenUp={goodWhenUp} />}
        {note && <span className="text-body-sm text-dark-on-surface-variant">{note}</span>}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[2px] opacity-70" style={{ background: `linear-gradient(90deg, transparent, ${hex}, transparent)` }} aria-hidden="true" />
    </article>
  );
}

/** Legenda warna + label (selalu menyertai grafik berwarna). */
export function Legend({ items }: { items: { label: string; hex: string; dashed?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-gutter-md gap-y-1">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5 text-body-sm text-dark-on-surface-variant">
          <span className="h-0 w-4 border-t-2" style={{ borderColor: i.hex, borderStyle: i.dashed ? "dashed" : "solid" }} aria-hidden="true" />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

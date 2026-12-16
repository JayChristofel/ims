"use client";

/**
 * Grafik SVG ringan untuk Dashboard, KPI, Aksi Gangguan Keamanan, dan Bangsit — tanpa library chart.
 * Setiap grafik punya ringkasan aria-label, tooltip interaktif (hover/ketuk/fokus, lihat chart-tooltip.tsx),
 * dan angka di ujung bar, sehingga informasi tidak bergantung pada warna saja.
 */
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { ChartFrame, useChartTooltip, type TipContent } from "./chart-tooltip";

export { ChartFrame, useChartTooltip, type TipContent, type TipRow } from "./chart-tooltip";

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
/** Lebar viewBox bawaan: 640 (≥ sm), 380 di ponsel agar teks sumbu tetap terbaca. */
function useChartWidth(width?: number) {
  const wide = useMediaQuery("(min-width: 640px)");
  return width ?? (wide ? 640 : 380);
}

export function TrendChart({ labels, series, height = 220, width, selected = null, onPick, ariaLabel }: { labels: string[]; series: Series[]; height?: number; /** Lebar koordinat viewBox; perkecil untuk panel sempit agar teks sumbu tetap terbaca. */ width?: number; selected?: number | null; onPick?: (i: number) => void; ariaLabel: string }) {
  const tt = useChartTooltip();
  const W = useChartWidth(width), H = height, L = 34, R = 12, T = 14, B = 26;
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const step = labels.length > (W < 500 ? 7 : 14) ? 2 : 1;
  const n = Math.max(labels.length, 1);
  const slot = (W - L - R) / n;
  const x = (i: number) => L + (n === 1 ? (W - L - R) / 2 : (i / (n - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const ticks = [0, max / 2, max];
  const hi = typeof tt.activeKey === "number" ? tt.activeKey : null;
  const tipOf = (i: number): TipContent => ({
    title: labels[i],
    rows: series.map((s) => ({ label: s.label, value: nf.format(s.values[i] ?? 0), hex: s.hex, dashed: s.dashed })),
    note: onPick ? (selected === i ? "Klik untuk melepas filter" : "Klik untuk memfilter") : undefined,
  });
  return (
    <ChartFrame tt={tt}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={ariaLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.06)" strokeDasharray={t === 0 ? undefined : "3 4"} />
            <text x={L - 6} y={y(t) + 3} textAnchor="end" fontSize="9.5" fill="#64748b">{nf.format(Math.round(t))}</text>
          </g>
        ))}
        {labels.map((l, i) => i % step === 0 && (
          <text key={l} x={x(i)} y={H - 8} textAnchor="middle" fontSize="9.5" fill={selected === i || hi === i ? "#e2e8f0" : "#64748b"} fontWeight={selected === i ? 600 : 400}>{l}</text>
        ))}
        {selected !== null && <rect x={x(selected) - slot / 2} y={T} width={slot} height={H - T - B} fill="rgba(103,232,249,0.06)" />}
        {hi !== null && <line x1={x(hi)} x2={x(hi)} y1={T} y2={H - B} stroke="rgba(226,232,240,0.28)" strokeDasharray="2 3" />}
        {series.map((s) => {
          const d = s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
          return (
            <g key={s.key}>
              {!s.dashed && <path d={`${d} L${x(s.values.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={s.hex} opacity="0.08" />}
              <path d={d} fill="none" stroke={s.hex} strokeWidth={s.dashed ? 1.6 : 2.4} strokeDasharray={s.dashed ? "5 4" : undefined} strokeLinejoin="round" opacity={s.dashed ? 0.75 : 1} style={s.dashed ? undefined : { filter: `drop-shadow(0 0 5px ${s.hex}88)` }} />
              {s.values.map((v, i) => (
                <circle key={i} cx={x(i)} cy={y(v)} r={(s.dashed ? 2.2 : 3.2) + (hi === i ? 1.6 : 0)} fill={s.dashed ? "#0a0f19" : s.hex} stroke={s.hex} strokeWidth="1.5" />
              ))}
            </g>
          );
        })}
        {labels.map((l, i) => (
          <rect
            key={`hit-${l}`}
            x={x(i) - slot / 2}
            y={T}
            width={slot}
            height={H - T - B}
            fill="transparent"
            className={cn("outline-none", onPick && "cursor-pointer")}
            {...tt.bind(tipOf(i), i)}
            {...(onPick
              ? {
                  role: "button",
                  tabIndex: 0,
                  "aria-label": `${l}: ${series.map((s) => `${s.label} ${nf.format(s.values[i] ?? 0)}`).join(", ")}. ${selected === i ? "Lepas filter" : "Filter"}`,
                  onClick: () => onPick(i),
                  onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(i); } },
                }
              : {})}
          />
        ))}
      </svg>
    </ChartFrame>
  );
}

/** Batang bertumpuk per kategori waktu (mis. korban pendatang/OAP/aparat per bulan). */
export function StackedBars({ labels, stacks, height = 220, width, selected = null, onPick, ariaLabel }: { labels: string[]; stacks: Series[]; height?: number; /** Lebar koordinat viewBox; perkecil untuk panel sempit agar teks sumbu tetap terbaca. */ width?: number; selected?: number | null; onPick?: (i: number) => void; ariaLabel: string }) {
  const tt = useChartTooltip();
  const W = useChartWidth(width), H = height, L = 34, R = 12, T = 14, B = 26;
  const totals = labels.map((_, i) => stacks.reduce((a, s) => a + (s.values[i] ?? 0), 0));
  const max = niceMax(Math.max(1, ...totals));
  const n = Math.max(labels.length, 1);
  const slot = (W - L - R) / n, bw = Math.min(28, slot * 0.62);
  const step = labels.length > (W < 500 ? 7 : 14) ? 2 : 1;
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const hi = typeof tt.activeKey === "number" ? tt.activeKey : null;
  const tipOf = (i: number): TipContent => ({
    title: labels[i],
    rows: [
      ...stacks.map((s) => ({ label: s.label, value: nf.format(s.values[i] ?? 0), hex: s.hex })),
      { label: "Total", value: nf.format(totals[i]), strong: true },
    ],
    note: onPick ? (selected === i ? "Klik untuk melepas filter" : "Klik untuk memfilter") : undefined,
  });
  return (
    <ChartFrame tt={tt}>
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
            <g
              key={l}
              opacity={dim ? 0.35 : 1}
              className={cn("outline-none", onPick && "cursor-pointer")}
              {...tt.bind(tipOf(i), i)}
              {...(onPick
                ? {
                    role: "button",
                    tabIndex: 0,
                    "aria-label": `${l}: ${stacks.map((s) => `${s.label} ${nf.format(s.values[i] ?? 0)}`).join(", ")}, total ${nf.format(totals[i])}. ${selected === i ? "Lepas filter" : "Filter"}`,
                    onClick: () => onPick(i),
                    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(i); } },
                  }
                : {})}
            >
              <rect x={L + slot * i} y={T} width={slot} height={H - T - B} fill={hi === i ? "rgba(255,255,255,0.04)" : "transparent"} rx="4" />
              {stacks.map((s) => {
                const v = s.values[i] ?? 0;
                if (!v) return null;
                const y0 = y(acc + v), h = y(acc) - y(acc + v);
                acc += v;
                return <rect key={s.key} x={cx - bw / 2} y={y0} width={bw} height={Math.max(h - 1, 1)} rx="2" fill={s.hex} />;
              })}
              {totals[i] > 0 && <text x={cx} y={y(totals[i]) - 4} textAnchor="middle" fontSize="9" fill="#cbd5e1">{totals[i]}</text>}
              {i % step === 0 && <text x={cx} y={H - 8} textAnchor="middle" fontSize="9.5" fill={selected === i || hi === i ? "#e2e8f0" : "#64748b"}>{l}</text>}
            </g>
          );
        })}
      </svg>
    </ChartFrame>
  );
}

/** Batang horizontal berperingkat (mis. sebaran wilayah top-N). Item teratas disorot. */
const RANK_TONE = {
  alert: { top: "linear-gradient(90deg,#7f1d1d,#ef4444)", rest: "linear-gradient(90deg,#78350f,#f59e0b)", topGlow: "#ef4444", topHex: "#ef4444", restHex: "#f59e0b", topText: "text-red-300" },
  intel: { top: "linear-gradient(90deg,#0e7490,#22d3ee,#a78bfa)", rest: "linear-gradient(90deg,#155e75,#38bdf8)", topGlow: "#22d3ee", topHex: "#22d3ee", restHex: "#38bdf8", topText: "text-cyan-200" },
} as const;

export function RankedBars({ items, selected = null, onPick, highlightTop = true, unit = "", valueLabel = "Jumlah", tone = "alert", ariaLabel }: { items: { label: string; value: number; sub?: string; /** Keterangan tambahan yang hanya tampil di tooltip. */ detail?: string }[]; selected?: string | null; onPick?: (label: string) => void; highlightTop?: boolean; unit?: string; valueLabel?: string; tone?: keyof typeof RANK_TONE; ariaLabel: string }) {
  const T = RANK_TONE[tone];
  const tt = useChartTooltip();
  const max = Math.max(1, ...items.map((i) => i.value));
  const sum = items.reduce((a, i) => a + i.value, 0);
  return (
    <ChartFrame tt={tt}>
    <ul className="flex flex-col gap-gutter-sm" aria-label={ariaLabel}>
      {items.map((it, i) => {
        const top = highlightTop && i === 0;
        const on = selected === it.label;
        const Tag = onPick ? "button" : "div";
        return (
          <li key={it.label}>
            <Tag
              {...tt.bind({
                title: it.label,
                rows: [
                  { label: valueLabel, value: `${nf.format(it.value)}${unit}`, hex: top ? T.topHex : T.restHex, strong: true },
                  { label: "Porsi", value: sum ? `${Math.round((it.value / sum) * 100)}%` : "—" },
                  { label: "Peringkat", value: `#${i + 1} dari ${items.length}` },
                ],
                note: [it.sub, it.detail, onPick ? (on ? "Klik untuk melepas filter" : "Klik untuk memfilter") : null].filter(Boolean).join(" · ") || undefined,
              }, it.label)}
              {...(onPick ? { type: "button" as const, onClick: () => onPick(it.label), "aria-pressed": on } : {})}
              className={cn("grid w-full grid-cols-[minmax(0,120px)_1fr_auto] items-center gap-gutter-md rounded-lg px-gutter-xs py-1 text-left", onPick && "transition-colors hover:bg-white/[0.04]", on && "bg-white/[0.06] ring-1 ring-cyan-300/30")}
            >
              <span className="truncate text-body-sm text-dark-on-surface">{it.label}</span>
              <span className="h-5 overflow-hidden rounded-md bg-white/[0.04]">
                <span
                  className="block h-full rounded-md transition-[width] duration-700"
                  style={{ width: `${(it.value / max) * 100}%`, background: top ? T.top : T.rest, boxShadow: top ? `0 0 14px -2px ${T.topGlow}` : undefined }}
                />
              </span>
              <span className={cn("min-w-[64px] text-right font-mono text-mono-sm tabular-nums", top ? T.topText : "text-dark-on-surface")}>
                {nf.format(it.value)}{unit}
                {it.sub && <span className="block text-[10px] text-dark-on-surface-variant">{it.sub}</span>}
              </span>
            </Tag>
          </li>
        );
      })}
    </ul>
    </ChartFrame>
  );
}

/** Garis mini tanpa sumbu (tren harian KPI). Hover/ketuk menampilkan nilai titik terdekat. */
export function Sparkline({ values, hex, className, labels, name = "Nilai" }: { values: number[]; hex: string; className?: string; labels?: string[]; name?: string }) {
  const tt = useChartTooltip();
  const W = 120, H = 32;
  const max = Math.max(1, ...values);
  const n = values.length;
  const px = (i: number) => (i / Math.max(n - 1, 1)) * W;
  const pts = values.map((v, i) => `${px(i).toFixed(1)},${(H - 2 - (v / max) * (H - 4)).toFixed(1)}`);
  const hi = typeof tt.activeKey === "number" ? tt.activeKey : null;
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1))));
    tt.show(e.currentTarget, { title: labels?.[i] ?? `Titik ${i + 1} dari ${n}`, rows: [{ label: name, value: nf.format(values[i] ?? 0), hex, strong: true }] }, i, { clientX: e.clientX, clientY: e.clientY, touch: e.pointerType !== "mouse" });
  };
  return (
    <ChartFrame tt={tt} className={cn("h-8 w-28", className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full cursor-crosshair touch-pan-y" aria-hidden="true" preserveAspectRatio="none" onPointerMove={pick} onPointerDown={pick}>
        <polyline points={`0,${H} ${pts.join(" ")} ${W},${H}`} fill={hex} opacity="0.12" />
        <polyline points={pts.join(" ")} fill="none" stroke={hex} strokeWidth="1.6" strokeLinejoin="round" />
        {hi !== null && <line x1={px(hi)} x2={px(hi)} y1={0} y2={H} stroke={hex} strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.8" />}
      </svg>
    </ChartFrame>
  );
}

export interface Segment { key: string; label: string; value: number; hex: string; sub?: string }

/** Donat proporsi (mis. tingkat ancaman profil). Segmen dapat di-hover/ketuk untuk detail. */
export function DonutChart({ segments, ariaLabel, centerLabel, centerValue, size = 144, unit = "" }: { segments: Segment[]; ariaLabel: string; centerLabel?: string; centerValue?: string | number; size?: number; unit?: string }) {
  const tt = useChartTooltip();
  const total = segments.reduce((a, s) => a + s.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  const hi = tt.activeKey;
  let offset = 0;
  return (
    <ChartFrame tt={tt} className="shrink-0">
      <svg viewBox="0 0 140 140" className="-rotate-90" style={{ width: size, height: size }} role="img" aria-label={ariaLabel}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="14" />
        {total > 0 && segments.map((s) => {
          const len = (s.value / total) * C;
          const start = offset;
          offset += len;
          if (!s.value) return null;
          return (
            <circle
              key={s.key}
              cx="70" cy="70" r={R} fill="none" stroke={s.hex}
              strokeWidth={hi === s.key ? 17 : 13}
              strokeDasharray={`${Math.max(len - 3, 0.5)} ${C}`}
              strokeDashoffset={-start}
              strokeLinecap="round"
              opacity={hi !== null && hi !== s.key ? 0.4 : 1}
              className="cursor-pointer transition-[stroke-width,opacity] duration-150"
              style={{ filter: `drop-shadow(0 0 6px ${s.hex})` }}
              {...tt.bind({ title: s.label, rows: [{ label: "Jumlah", value: `${nf.format(s.value)}${unit}`, hex: s.hex, strong: true }, { label: "Porsi", value: `${Math.round((s.value / total) * 100)}%` }], note: s.sub }, s.key)}
            />
          );
        })}
        <g transform="rotate(90 70 70)" className="pointer-events-none">
          <text x="70" y={centerLabel ? 66 : 70} textAnchor="middle" dominantBaseline="central" className="fill-dark-on-surface font-display text-[28px] font-semibold">{centerValue ?? nf.format(total)}</text>
          {centerLabel && <text x="70" y="88" textAnchor="middle" className="fill-dark-on-surface-variant font-mono text-[8.5px] uppercase tracking-[0.14em]">{centerLabel}</text>}
        </g>
      </svg>
    </ChartFrame>
  );
}

/** Batang proporsi satu baris (mis. sebaran status atau substansi). Setiap segmen punya tooltip. */
export function ProportionBar({ segments, ariaLabel, unit = "", className }: { segments: Segment[]; ariaLabel: string; unit?: string; className?: string }) {
  const tt = useChartTooltip();
  const total = segments.reduce((a, s) => a + s.value, 0);
  return (
    <ChartFrame tt={tt} className={className}>
      <div className="flex h-3 gap-px overflow-hidden rounded-full bg-white/[0.04]" role="img" aria-label={ariaLabel}>
        {total > 0 && segments.map((s) => s.value > 0 && (
          <span
            key={s.key}
            className={cn("h-full transition-opacity", tt.activeKey !== null && tt.activeKey !== s.key && "opacity-40")}
            style={{ width: `${(s.value / total) * 100}%`, background: s.hex, boxShadow: `0 0 10px -2px ${s.hex}` }}
            {...tt.bind({ title: s.label, rows: [{ label: "Jumlah", value: `${nf.format(s.value)}${unit}`, hex: s.hex, strong: true }, { label: "Porsi", value: `${Math.round((s.value / total) * 100)}%` }], note: s.sub }, s.key)}
          />
        ))}
      </div>
    </ChartFrame>
  );
}

/** Indikator perubahan terhadap periode sebelumnya. `goodWhenUp` menentukan warna. */
export function DeltaPill({ delta, goodWhenUp = true, label = "vs periode lalu", unit = "%" }: { delta: number | null; goodWhenUp?: boolean; label?: string; /** "%" (persen) atau " poin" (selisih poin persen). */ unit?: string }) {
  if (delta === null) return <span className="font-mono text-[10.5px] text-dark-on-surface-variant">— {label}</span>;
  const up = delta > 0, flat = delta === 0;
  const good = flat ? null : up === goodWhenUp;
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-mono text-[10.5px] tabular-nums", good === null ? "text-dark-on-surface-variant" : good ? "text-emerald-300" : "text-red-300")}>
      <Icon name={flat ? "trending_flat" : up ? "trending_up" : "trending_down"} className="text-[16px]" />
      {up ? "+" : ""}{nf.format(delta)}{unit} <span className="text-dark-on-surface-variant">{label}</span>
    </span>
  );
}

/** Kartu KPI dengan angka besar, delta, dan sparkline. */
export function KpiCard({ title, icon, value, suffix, delta, goodWhenUp = true, note, hex, spark, sparkLabels, className }: { title: string; icon: string; value: number | string | null; suffix?: string; delta?: number | null; goodWhenUp?: boolean; note?: string; hex: string; spark?: number[]; sparkLabels?: string[]; className?: string }) {
  return (
    <article className={cn("surface relative flex min-w-0 flex-col gap-gutter-sm overflow-hidden p-gutter-lg", className)}>
      <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-[0.16] blur-2xl" style={{ background: hex }} aria-hidden="true" />
      <header className="flex items-center justify-between gap-gutter-sm">
        <h3 className="eyebrow">{title}</h3>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border" style={{ borderColor: `${hex}55`, background: `${hex}1f`, color: hex }} aria-hidden="true">
          <Icon name={icon} className="text-[18px]" />
        </span>
      </header>
      <div className="flex items-end justify-between gap-gutter-sm">
        <p className="font-display text-[34px] font-semibold leading-none tabular-nums text-dark-on-surface">
          {value === null ? "—" : typeof value === "number" ? nf.format(value) : value}
          {suffix && value !== null && <span className="ml-1 text-[16px] text-dark-on-surface-variant">{suffix}</span>}
        </p>
        {spark && spark.length > 1 && <Sparkline values={spark} labels={sparkLabels} name={title} hex={hex} className="w-20 shrink sm:w-28" />}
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

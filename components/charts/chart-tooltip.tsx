"use client";

/**
 * Tooltip seragam untuk semua grafik LENSA.
 *
 * Pemakaian:
 *   const tt = useChartTooltip();
 *   <ChartFrame tt={tt}>
 *     <svg>… <rect {...tt.bind({ title: "Agu 26", rows: [{ label: "Aksi", value: "12", hex: "#ef4444" }] }, i)} /> …</svg>
 *   </ChartFrame>
 *
 * - Mouse: muncul saat hover, mengikuti pointer, hilang saat keluar.
 * - Sentuh: ketuk untuk menampilkan; ketuk di luar grafik untuk menutup.
 * - Keyboard: elemen yang dapat difokus menampilkan tooltip saat fokus.
 * Tooltip bersifat visual (aria-hidden); informasi yang sama tersedia lewat aria-label grafik.
 */
import { useEffect, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface TipRow { label: string; value: string; hex?: string; dashed?: boolean; strong?: boolean }
export interface TipContent { title: string; rows?: TipRow[]; note?: string }
interface TipState extends TipContent { x: number; y: number; w: number; h: number; key: string | number | null; touch: boolean }

export type ChartTooltipApi = ReturnType<typeof useChartTooltip>;

export function useChartTooltip() {
  const [tip, setTip] = useState<TipState | null>(null);

  /** Tampilkan tooltip relatif terhadap `[data-chart-root]` terdekat. Tanpa koordinat → di atas elemen target. */
  const show = (target: Element, content: TipContent, key: string | number | null = null, at?: { clientX: number; clientY: number; touch?: boolean }) => {
    const root = target.closest("[data-chart-root]");
    if (!root) return;
    const box = root.getBoundingClientRect();
    let x: number, y: number;
    if (at) {
      x = at.clientX - box.left;
      y = at.clientY - box.top;
    } else {
      const r = target.getBoundingClientRect();
      x = r.left + r.width / 2 - box.left;
      y = r.top + r.height / 2 - box.top;
    }
    setTip({ ...content, x, y, w: box.width, h: box.height, key, touch: at?.touch ?? false });
  };
  const hide = () => setTip(null);

  /** Event handler siap pakai untuk satu titik data (SVG atau HTML). */
  const bind = (content: TipContent, key: string | number | null = null) => ({
    onPointerMove: (e: PointerEvent<Element>) => show(e.currentTarget, content, key, { clientX: e.clientX, clientY: e.clientY, touch: e.pointerType !== "mouse" }),
    onPointerDown: (e: PointerEvent<Element>) => show(e.currentTarget, content, key, { clientX: e.clientX, clientY: e.clientY, touch: e.pointerType !== "mouse" }),
    onPointerLeave: (e: PointerEvent<Element>) => { if (e.pointerType === "mouse") hide(); },
    onFocus: (e: FocusEvent<Element>) => show(e.currentTarget, content, key),
    onBlur: hide,
  });

  return { tip, show, hide, bind, activeKey: tip?.key ?? null };
}

/** Pembungkus grafik: titik acuan posisi tooltip + penutup tooltip sentuh saat mengetuk di luar. */
export function ChartFrame({ tt, children, className }: { tt: ChartTooltipApi; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { tip, hide } = tt;
  const touchOpen = !!tip?.touch;
  useEffect(() => {
    if (!touchOpen) return;
    const onDown = (e: globalThis.PointerEvent) => { if (!ref.current?.contains(e.target as Node)) hide(); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [touchOpen, hide]);
  return (
    <div ref={ref} data-chart-root="" className={cn("relative", className)} onPointerLeave={(e) => { if (e.pointerType === "mouse") hide(); }}>
      {children}
      <ChartTooltip tip={tip} />
    </div>
  );
}

function ChartTooltip({ tip }: { tip: TipState | null }) {
  if (!tip) return null;
  // Balik ke kiri bila pointer di separuh kanan; jaga tetap di dalam bingkai grafik.
  const flip = tip.x > tip.w / 2;
  const left = Math.max(4, Math.min(tip.w - 4, tip.x + (flip ? -14 : 14)));
  // Bingkai kecil (mis. sparkline): tooltip di atas pointer agar tidak terpotong kartu.
  const small = tip.h < 80;
  const top = small ? tip.y - 10 : Math.max(8, Math.min(tip.h - 8, tip.y));
  const vert = small ? "-100%" : tip.y < 40 ? "0%" : tip.y > tip.h - 40 ? "-100%" : "-50%";
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-30 w-max min-w-[132px] max-w-[240px] rounded-xl border border-white/10 bg-[#070b16]/95 px-3 py-2 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.9)] backdrop-blur"
      style={{ left, top, transform: `translate(${flip ? "-100%" : "0"}, ${vert})` }}
    >
      <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-dark-on-surface-variant">{tip.title}</p>
      {tip.rows && tip.rows.length > 0 && (
        <ul className="mt-1 flex flex-col gap-0.5">
          {tip.rows.map((r) => (
            <li key={r.label} className="flex items-center justify-between gap-gutter-md text-[12px]">
              <span className="flex min-w-0 items-center gap-1.5 text-dark-on-surface-variant">
                {r.hex && (r.dashed
                  ? <span className="h-0 w-3 shrink-0 border-t-2 border-dashed" style={{ borderColor: r.hex }} />
                  : <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: r.hex, boxShadow: `0 0 6px ${r.hex}` }} />)}
                <span className="truncate">{r.label}</span>
              </span>
              <span className={cn("font-mono tabular-nums", r.strong ? "font-semibold text-dark-on-surface" : "text-dark-on-surface")}>{r.value}</span>
            </li>
          ))}
        </ul>
      )}
      {tip.note && <p className="mt-1 border-t border-white/[0.07] pt-1 text-[11px] text-dark-on-surface-variant">{tip.note}</p>}
    </div>
  );
}

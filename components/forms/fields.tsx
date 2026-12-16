import type { ReactNode } from "react";
import { CLASSIFICATIONS, CLASSIFICATION_META, SOURCES, SOURCE_META, clearanceNum, type Classification } from "@/lib/domain";
import { Icon } from "@/components/ui/icon";

export const inputCls =
  "w-full rounded-lg border border-white/10 bg-dark-surface-container-lowest/70 px-gutter-md py-[9px] text-body-md text-dark-on-surface shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)] transition-colors placeholder:text-dark-outline hover:border-white/20 focus:border-dark-primary/70 focus:outline-none focus:ring-2 focus:ring-dark-primary/20 disabled:opacity-60";
export const btnPrimary =
  "inline-flex items-center justify-center gap-gutter-sm rounded-lg bg-gradient-to-b from-cyan-300 to-cyan-500 px-gutter-lg py-[9px] font-label text-label-lg text-cyan-950 shadow-[0_0_0_1px_rgba(103,232,249,0.4),0_8px_24px_-8px_rgba(34,211,238,0.55)] transition-[filter,transform] duration-150 hover:brightness-110 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none";
export const btnSecondary =
  "inline-flex items-center justify-center gap-gutter-sm rounded-lg border border-white/10 bg-white/[0.04] px-gutter-lg py-[9px] font-label text-label-lg text-dark-on-surface transition-colors duration-150 hover:border-white/20 hover:bg-white/[0.08] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50";
export const btnDanger =
  "inline-flex items-center justify-center gap-gutter-sm rounded-lg border border-red-400/25 bg-red-500/10 px-gutter-lg py-[9px] font-label text-label-lg text-red-200 transition-colors duration-150 hover:bg-red-500/20 disabled:opacity-50";
/** Tombol ikon/teks ringkas untuk toolbar. */
export const btnTool =
  "inline-flex h-9 items-center gap-gutter-xs rounded-lg border border-white/10 bg-white/[0.035] px-gutter-md font-label text-label-lg text-dark-on-surface transition-colors duration-150 hover:border-white/20 hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-40 aria-pressed:border-dark-primary/60 aria-pressed:bg-dark-primary/10 aria-pressed:text-dark-primary";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-gutter-xs">
      <span className="font-label text-label-sm uppercase tracking-[0.08em] text-dark-on-surface-variant">{label}</span>
      {children}
      {hint && <span className="text-body-sm text-dark-on-surface-variant">{hint}</span>}
    </label>
  );
}

/** Tag wajib setiap input: sumber (tim), klasifikasi, rating reliabilitas (A–F) & informasi (1–6). */
export function SourceTagFields({ clearance, defaultSource = "timsus", minLevel = 1, defaultClassification, hideSource = false }: { clearance: Classification; defaultSource?: string; minLevel?: number; defaultClassification?: Classification; hideSource?: boolean }) {
  const allowed = CLASSIFICATIONS.filter((c) => clearanceNum(c) <= clearanceNum(clearance) && clearanceNum(c) >= minLevel);
  return (
    <fieldset className="flex flex-col gap-gutter-md rounded-xl border border-dark-primary/15 bg-dark-primary/[0.03] p-gutter-lg">
      <legend className="eyebrow px-gutter-xs !text-dark-primary">Tag Intelijen · wajib</legend>
      <div className="grid grid-cols-2 gap-gutter-md">
        {!hideSource && (
          <Field label="Sumber Input">
            <select name="source" required defaultValue={defaultSource} className={inputCls}>
              {SOURCES.map((s) => <option key={s} value={s}>{SOURCE_META[s].label}</option>)}
            </select>
          </Field>
        )}
        <Field label="Klasifikasi">
          <select name="classification" required defaultValue={defaultClassification && allowed.includes(defaultClassification) ? defaultClassification : allowed.includes("terbatas") ? "terbatas" : allowed[0]} className={inputCls}>
            {allowed.map((c) => <option key={c} value={c}>{CLASSIFICATION_META[c].label} ({CLASSIFICATION_META[c].level})</option>)}
          </select>
        </Field>
        <Field label="Reliabilitas Sumber">
          <select name="reliability" defaultValue="" className={inputCls}>
            <option value="">—</option>
            {["A", "B", "C", "D", "E", "F"].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Kualitas Informasi">
          <select name="infoQuality" defaultValue="" className={inputCls}>
            <option value="">—</option>
            {["1", "2", "3", "4", "5", "6"].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
      </div>
    </fieldset>
  );
}

/** Baris tombol penutup form (Batal/Simpan). Ponsel: tombol selebar layar, aksi utama di atas. Desktop: rata kanan. */
export function FormActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col-reverse gap-gutter-sm sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto">{children}</div>;
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-center gap-gutter-sm rounded-lg border border-red-400/25 bg-red-500/10 px-gutter-md py-gutter-sm">
      <Icon name="error" className="text-[20px] text-red-300" />
      <span className="text-body-sm text-dark-on-surface">{message}</span>
    </div>
  );
}

/** Ambil nilai string dari FormData; kosong → undefined. */
export function str(fd: FormData, key: string): string | undefined {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v : undefined;
}

export function numOrUndef(fd: FormData, key: string): number | undefined {
  const v = str(fd, key);
  return v === undefined ? undefined : Number(v);
}

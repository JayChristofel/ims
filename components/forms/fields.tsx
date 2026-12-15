import type { ReactNode } from "react";
import { CLASSIFICATIONS, CLASSIFICATION_META, SOURCES, SOURCE_META, clearanceNum, type Classification } from "@/lib/domain";

export const inputCls =
  "w-full rounded border border-dark-outline-variant bg-dark-surface-container-low px-gutter-md py-gutter-sm text-body-md text-dark-on-surface placeholder:text-dark-outline focus:border-dark-primary focus:outline-none focus:ring-1 focus:ring-dark-primary";
export const btnPrimary =
  "inline-flex items-center justify-center gap-gutter-sm rounded bg-dark-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-dark-on-primary transition-colors duration-150 hover:bg-dark-primary-container hover:text-dark-on-primary-container disabled:cursor-not-allowed disabled:opacity-60";
export const btnSecondary =
  "inline-flex items-center justify-center gap-gutter-sm rounded border border-dark-outline-variant bg-dark-surface-container-high px-gutter-lg py-gutter-sm font-label text-label-lg text-dark-on-surface transition-colors duration-150 hover:bg-dark-surface-container-highest disabled:opacity-60";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-gutter-xs">
      <span className="font-label text-label-lg text-dark-on-surface">{label}</span>
      {children}
      {hint && <span className="text-body-sm text-dark-on-surface-variant">{hint}</span>}
    </label>
  );
}

/** Tag wajib setiap input: sumber (1–6), klasifikasi, rating reliabilitas (A–F) & informasi (1–6). */
export function SourceTagFields({ clearance, defaultSource = "tim_khusus" }: { clearance: Classification; defaultSource?: string }) {
  const allowed = CLASSIFICATIONS.filter((c) => clearanceNum(c) <= clearanceNum(clearance));
  return (
    <fieldset className="flex flex-col gap-gutter-md rounded border border-dark-outline-variant bg-dark-surface-container-low p-gutter-md">
      <legend className="px-gutter-xs font-mono text-mono-sm uppercase text-dark-on-surface-variant">Tag Intelijen (wajib)</legend>
      <div className="grid grid-cols-2 gap-gutter-md">
        <Field label="Sumber Input">
          <select name="source" required defaultValue={defaultSource} className={inputCls}>
            {SOURCES.map((s) => <option key={s} value={s}>{SOURCE_META[s].label}</option>)}
          </select>
        </Field>
        <Field label="Klasifikasi">
          <select name="classification" required defaultValue={allowed.includes("terbatas") ? "terbatas" : allowed[0]} className={inputCls}>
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

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-center gap-gutter-sm rounded border border-dark-error-container bg-dark-surface-container-high px-gutter-md py-gutter-sm">
      <span className="material-symbols-outlined text-headline-md text-dark-error" aria-hidden="true">error</span>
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

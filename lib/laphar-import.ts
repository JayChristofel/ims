/**
 * Pemetaan rekap laporan harian manual (Excel/CSV) ke butir laporan harian (rev 1.2).
 * Kolom contoh: No | Tanggal | Petugas | Sumber | Tokoh YDM/Sas Antara | Klaster | Inti Laporan | Ket.
 */
import type { LapharSubstance } from "@/lib/domain";

export const IMPORT_FIELDS = [
  { key: "reportDate", label: "Tanggal", required: true, aliases: ["tanggal", "tgl", "date"] },
  { key: "officerCode", label: "Petugas", required: true, aliases: ["petugas", "pelapor", "officer"] },
  { key: "informant", label: "Sumber", required: false, aliases: ["sumber", "narasumber", "informan"] },
  { key: "keyFigure", label: "Tokoh YDM / Sasaran Antara", required: false, aliases: ["tokoh", "ydm", "sasaran"] },
  { key: "substance", label: "Klaster Substansi", required: false, aliases: ["klaster", "substansi", "kategori"] },
  { key: "summary", label: "Inti Laporan", required: true, aliases: ["inti", "laporan", "isi", "uraian"] },
  { key: "remarks", label: "Keterangan", required: false, aliases: ["ket", "keterangan", "catatan"] },
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number]["key"];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Tebak kolom CSV untuk setiap field dari nama header. */
export function guessMapping(header: string[]): Record<ImportField, number | null> {
  const used = new Set<number>();
  const out = {} as Record<ImportField, number | null>;
  for (const f of IMPORT_FIELDS) {
    const idx = header.findIndex((h, i) => !used.has(i) && f.aliases.some((a) => norm(h).split(" ").includes(a) || norm(h).startsWith(a)));
    out[f.key] = idx >= 0 ? idx : null;
    if (idx >= 0) used.add(idx);
  }
  return out;
}

/** dd/mm/yyyy, dd-mm-yyyy, yyyy-mm-dd → yyyy-mm-dd; selain itu null. */
export function parseDateId(s: string): string | null {
  const t = s.trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

const KEYWORDS: [LapharSubstance, RegExp][] = [
  ["pergerakan", /gerak|pindah|geser|bergeser/],
  ["konsolidasi", /konsolid|pertemuan|rapat|kumpul/],
  ["pengadaan_senamu", /senamu|senjata|amunisi|amunis/],
  ["bahan_makanan", /makan|bama|logistik/],
  ["pendanaan", /dana|uang|iuran|pungut/],
  ["aksi_gangguan", /gangguan|tembak|serang|bakar|aksi/],
  ["provokasi_media", /provokasi|media|medsos|sosial/],
];

/** Petakan teks klaster bebas ke enum; kode yang tidak dikenal (mis. "SBM") → "lainnya" + catatan kode asal. */
export function mapSubstance(raw: string): { substance: LapharSubstance; note: string | null } {
  const t = raw.toLowerCase().trim();
  if (!t) return { substance: "lainnya", note: "Klaster kosong pada rekap asal" };
  for (const [s, re] of KEYWORDS) if (re.test(t)) return { substance: s, note: null };
  if (/lain/.test(t)) return { substance: "lainnya", note: "Lainnya (rekap asal)" };
  return { substance: "lainnya", note: `Kode asal: ${raw.trim()}` };
}

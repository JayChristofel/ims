import type { NextRequest } from "next/server";
import { badRequest, previewWriteBlock } from "@/lib/auth/api";
import { json, notMigrated, readJson, secured } from "@/lib/api";
import { lapharCreate, lapharImport } from "@/lib/validation";

/** Impor rekap laporan harian (CSV yang sudah dipetakan di klien). Semua baris divalidasi ulang di server. */
export function POST(request: NextRequest) {
  return secured({}, async () => {
    const parsed = lapharImport.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const errors = parsed.data.rows
      .map((row, i) => {
        const r = lapharCreate.safeParse({ ...row, front: parsed.data.front });
        return r.success ? null : { row: i + 1, message: r.error.issues[0]?.message ?? "Tidak valid" };
      })
      .filter((e): e is { row: number; message: string } => e !== null);
    if (errors.length) return json({ error: `${errors.length} baris tidak valid.`, errors: errors.slice(0, 50) }, 400);
    return previewWriteBlock() ?? notMigrated();
  });
}

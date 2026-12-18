import type { NextRequest } from "next/server";
import { badRequest, previewWriteBlock } from "@/lib/auth/api";
import { lapharItems } from "@/drizzle/schema";
import { json, readJson, secured } from "@/lib/api";
import { canReport } from "@/lib/admin";
import { withRls } from "@/lib/db";
import { lapharValues, NO_TEAM_MESSAGE } from "@/lib/panel-data";
import { lapharCreate, lapharImport, type LapharCreateInput } from "@/lib/validation";

/** Impor rekap laporan harian (CSV yang sudah dipetakan di klien). Semua baris divalidasi ulang di server. */
export function POST(request: NextRequest) {
  return secured({ perm: "reporting.create" }, async (user) => {
    const parsed = lapharImport.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const valid: LapharCreateInput[] = [];
    const errors: { row: number; message: string }[] = [];
    parsed.data.rows.forEach((row, i) => {
      const r = lapharCreate.safeParse({ ...row, front: parsed.data.front });
      if (r.success) valid.push(r.data);
      else errors.push({ row: i + 1, message: r.error.issues[0]?.message ?? "Tidak valid" });
    });
    if (errors.length) return json({ error: `${errors.length} baris tidak valid.`, errors: errors.slice(0, 50) }, 400);
    const blocked = previewWriteBlock();
    if (blocked) return blocked;
    // Satu transaksi: semua baris masuk atau tidak sama sekali. Dipecah agar jumlah parameter query tetap di bawah batas Postgres.
    const ok = await withRls(user.id, async (tx) => {
      if (!(await canReport(tx, user.id))) return false;
      const values = valid.map((v) => lapharValues(v, user.id));
      for (let i = 0; i < values.length; i += 500) await tx.insert(lapharItems).values(values.slice(i, i + 500));
      return true;
    });
    return ok ? json({ imported: valid.length }, 201) : badRequest(NO_TEAM_MESSAGE);
  });
}

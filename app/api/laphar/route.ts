import type { NextRequest } from "next/server";
import { badRequest, previewWriteBlock } from "@/lib/auth/api";
import { json, notMigrated, readJson, secured } from "@/lib/api";
import { isUiPreview } from "@/lib/preview";
import { previewLaphar } from "@/lib/preview-rev12";
import { lapharCreate, lapharQuery } from "@/lib/validation";

/** Butir laporan harian (rev 1.2). Tabel laphar_items belum dimigrasikan → mode backend menjawab 501. */
export function GET(request: NextRequest) {
  return secured({}, async () => {
    const q = lapharQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!q.success) return badRequest("Parameter front tidak valid.");
    if (isUiPreview()) return json(previewLaphar(q.data.front));
    return notMigrated();
  });
}

export function POST(request: NextRequest) {
  return secured({}, async () => {
    // Validasi dulu agar pesan kesalahan form tetap bisa dicoba di mode UI.
    const parsed = lapharCreate.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    return previewWriteBlock() ?? notMigrated();
  });
}

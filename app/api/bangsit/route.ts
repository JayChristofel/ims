import type { NextRequest } from "next/server";
import { badRequest, previewWriteBlock } from "@/lib/auth/api";
import { json, notMigrated, readJson, secured } from "@/lib/api";
import { isUiPreview } from "@/lib/preview";
import { previewBangsitList } from "@/lib/preview-rev12";
import { bangsitSave } from "@/lib/validation";

/** Daftar & penyimpanan Bangsit (situation_briefs, rev 1.2). */
export function GET() {
  return secured({}, async () => (isUiPreview() ? json(previewBangsitList()) : notMigrated()));
}

export function POST(request: NextRequest) {
  return secured({}, async () => {
    const parsed = bangsitSave.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    if (parsed.data.from > parsed.data.to) return badRequest("Tanggal awal harus sebelum tanggal akhir.");
    return previewWriteBlock() ?? notMigrated();
  });
}

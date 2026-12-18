import type { NextRequest } from "next/server";
import { lapharItems } from "@/drizzle/schema";
import { badRequest, previewWriteBlock } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { withRls } from "@/lib/db";
import { canReport } from "@/lib/admin";
import { lapharValues, listLaphar, NO_TEAM_MESSAGE } from "@/lib/panel-data";
import { isUiPreview } from "@/lib/preview";
import { previewLaphar } from "@/lib/preview-rev12";
import { lapharCreate, lapharQuery } from "@/lib/validation";

/** Butir laporan harian (rev 1.2). */
export function GET(request: NextRequest) {
  return secured({ perm: "reporting.view" }, async (user) => {
    const q = lapharQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!q.success) return badRequest("Parameter front tidak valid.");
    if (isUiPreview()) return json(previewLaphar(q.data.front));
    return json(await withRls(user.id, (tx) => listLaphar(tx, q.data.front)));
  });
}

export function POST(request: NextRequest) {
  return secured({ perm: "reporting.create" }, async (user) => {
    // Validasi dulu agar pesan kesalahan form tetap bisa dicoba di mode UI.
    const parsed = lapharCreate.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const blocked = previewWriteBlock();
    if (blocked) return blocked;
    const id = await withRls(user.id, async (tx) => {
      if (!(await canReport(tx, user.id))) return null;
      const [row] = await tx.insert(lapharItems).values(lapharValues(parsed.data, user.id)).returning({ id: lapharItems.id });
      return row.id;
    });
    return id ? json({ id }, 201) : badRequest(NO_TEAM_MESSAGE);
  });
}

import { desc } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { situationBriefs } from "@/drizzle/schema";
import { badRequest, previewWriteBlock } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { withRls } from "@/lib/db";
import type { BangsitDto } from "@/lib/domain";
import { loadBangsitSnapshot } from "@/lib/panel-data";
import { isUiPreview } from "@/lib/preview";
import { previewBangsitList } from "@/lib/preview-rev12";
import { bangsitSave } from "@/lib/validation";

/** Daftar & penyimpanan Bangsit (situation_briefs, rev 1.2). */
export function GET() {
  return secured({ perm: "bangsit.view" }, async (user) => {
    if (isUiPreview()) return json(previewBangsitList());
    const rows = await withRls(user.id, (tx) =>
      tx
        .select({
          id: situationBriefs.id,
          title: situationBriefs.title,
          periodStart: situationBriefs.periodStart,
          periodEnd: situationBriefs.periodEnd,
          status: situationBriefs.status,
          version: situationBriefs.version,
          classification: situationBriefs.classification,
          updatedAt: situationBriefs.updatedAt,
        })
        .from(situationBriefs)
        .orderBy(desc(situationBriefs.periodEnd), desc(situationBriefs.updatedAt))
        .limit(200),
    );
    return json(rows.map((r): BangsitDto => ({ ...r, updatedAt: r.updatedAt.toISOString() })));
  });
}

export function POST(request: NextRequest) {
  return secured({ perm: "bangsit.create" }, async (user) => {
    const parsed = bangsitSave.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    if (parsed.data.from > parsed.data.to) return badRequest("Tanggal awal harus sebelum tanggal akhir.");
    const blocked = previewWriteBlock();
    if (blocked) return blocked;
    const { title, from, to, fronts, clusters, narrative, submit } = parsed.data;
    const id = await withRls(user.id, async (tx) => {
      // Angka dihitung ulang di server lalu dibekukan; snapshot dari klien tidak pernah dipercaya.
      const { snapshot, classification } = await loadBangsitSnapshot(tx, { from, to, fronts, clusters });
      const [row] = await tx
        .insert(situationBriefs)
        .values({ title, periodStart: from, periodEnd: to, frontScope: fronts, clusterScope: clusters, snapshot, narrative, classification, status: submit ? "review" : "draft", createdBy: user.id })
        .returning({ id: situationBriefs.id });
      return row.id;
    });
    return json({ id }, 201);
  });
}

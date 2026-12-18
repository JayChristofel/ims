import { desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { dailyReports, reportVersions } from "@/drizzle/schema";
import { badRequest, notFoundJson } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { withRls } from "@/lib/db";
import { FRONTS, type ReportDetailDto, type ReportStatus } from "@/lib/domain";
import { isUiPreview, previewReportDetail } from "@/lib/preview";
import { contentKey, toReportDto } from "@/lib/reports";
import { reportUpdate } from "@/lib/validation";

export function GET(_r: NextRequest, ctx: RouteContext<"/api/reports/[id]">) {
  return secured({ perm: "reporting.view" }, async (user) => {
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
    if (isUiPreview()) {
      for (const f of FRONTS) {
        const d = previewReportDetail(f, id);
        if (d) return json(d);
      }
      return notFoundJson();
    }
    const detail = await withRls(user.id, async (tx): Promise<ReportDetailDto | null> => {
      const [r] = await tx.select().from(dailyReports).where(eq(dailyReports.id, id));
      if (!r) return null;
      const vs = await tx.select().from(reportVersions).where(eq(reportVersions.reportId, id)).orderBy(desc(reportVersions.version)).limit(50);
      return {
        ...toReportDto(r),
        versions: vs.map((v) => {
          const s = v.snapshot as Record<string, unknown>;
          const text = (k: string) => (typeof s[k] === "string" ? (s[k] as string) : "");
          return {
            version: v.version,
            createdAt: v.createdAt.toISOString(),
            status: (typeof s.status === "string" ? s.status : "draft") as ReportStatus,
            content: text(contentKey(r.front).replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)),
            summary: typeof s.summary === "string" ? s.summary : null,
          };
        }),
      };
    });
    return detail ? json(detail) : notFoundJson();
  });
}

export function PATCH(request: NextRequest, ctx: RouteContext<"/api/reports/[id]">) {
  return secured({ write: true, perm: "reporting.edit" }, async (user) => {
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
    const parsed = reportUpdate.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const v = parsed.data;
    const updated = await withRls(user.id, async (tx) => {
      const [cur] = await tx.select({ front: dailyReports.front, status: dailyReports.status }).from(dailyReports).where(eq(dailyReports.id, id));
      if (!cur) return null;
      // Hanya Draft yang dapat disunting; perubahan setelah Review harus kembali ke Draft (dipaksa juga oleh trigger DB).
      if (cur.status !== "draft") return "locked" as const;
      const set: Partial<typeof dailyReports.$inferInsert> = {};
      if (v.content !== undefined) set[contentKey(cur.front)] = v.content;
      if (v.summary !== undefined) set.summary = v.summary;
      if (v.classification) set.classification = v.classification;
      const rows = await tx.update(dailyReports).set(set).where(eq(dailyReports.id, id)).returning({ id: dailyReports.id });
      return rows.length ? "ok" : null;
    });
    if (updated === "locked") return badRequest("Hanya laporan berstatus Draft yang dapat diubah.");
    return updated ? json({ id }) : notFoundJson();
  });
}

export function DELETE(_r: NextRequest, ctx: RouteContext<"/api/reports/[id]">) {
  return secured({ write: true, perm: "reporting.delete" }, async (user) => {
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
    const res = await withRls(user.id, async (tx) => {
      const [cur] = await tx.select({ status: dailyReports.status }).from(dailyReports).where(eq(dailyReports.id, id));
      if (!cur) return null;
      if (cur.status !== "draft") return "locked" as const;
      await tx.delete(dailyReports).where(eq(dailyReports.id, id));
      return "ok" as const;
    });
    if (res === "locked") return badRequest("Hanya Draft yang dapat dihapus.");
    return res ? json({ id }) : notFoundJson();
  });
}

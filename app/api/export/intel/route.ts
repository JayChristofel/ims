import { desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { intelEntries } from "@/drizzle/schema";
import { badRequest } from "@/lib/auth/api";
import { secured } from "@/lib/api";
import { logAudit } from "@/lib/auth/audit";
import { toCsv } from "@/lib/csv";
import { withRls } from "@/lib/db";
import { isUiPreview, previewEntries } from "@/lib/preview";
import { frontQuery } from "@/lib/validation";

export function GET(request: NextRequest) {
  return secured({ perm: "dashboard.view" }, async (user) => {
    const q = frontQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!q.success) return badRequest("Parameter front tidak valid.");
    const front = q.data.front;

    let rows: unknown[][];
    if (isUiPreview()) {
      rows = previewEntries(front).map((e) => [e.created_at, e.panel, e.front, e.source, e.classification, e.reliability, e.info_quality, e.title]);
    } else {
      const data = await withRls(user.id, (tx) => tx.select().from(intelEntries).where(eq(intelEntries.front, front)).orderBy(desc(intelEntries.createdAt)).limit(10_000));
      rows = data.map((e) => [e.createdAt.toISOString(), e.panel, e.front, e.source, e.classification, e.reliability, e.infoQuality, e.title]);
      await logAudit({ userId: user.id, action: "EXPORT", resourceType: "intel_entries", meta: { front, rows: rows.length } });
    }
    return new Response(toCsv(["waktu", "panel", "front", "sumber", "klasifikasi", "reliabilitas", "kualitas_info", "judul"], rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="intel-${front}-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}

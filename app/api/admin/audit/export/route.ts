import { and, desc, eq, gte, ilike, lte } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { auditLogs, userProfiles } from "@/drizzle/schema";
import { badRequest } from "@/lib/auth/api";
import { likePattern, secured } from "@/lib/api";
import { logAudit } from "@/lib/auth/audit";
import { toCsv } from "@/lib/csv";
import { withRls } from "@/lib/db";
import { isUiPreview, previewAudit } from "@/lib/preview";
import { auditQuery } from "@/lib/validation";

export function GET(request: NextRequest) {
  return secured({ perm: "audit.view" }, async (user) => {
    const q = auditQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!q.success) return badRequest("Parameter tidak valid.");
    const f = q.data;

    let data: unknown[][];
    if (isUiPreview()) {
      data = previewAudit(f.action, f.q).rows.map((r) => [r.createdAt, r.userName, r.action, r.resourceType, r.resourceId, r.ipAddress]);
    } else {
      const rows = await withRls(user.id, (tx) =>
        tx
          .select({ at: auditLogs.createdAt, name: userProfiles.fullName, action: auditLogs.action, type: auditLogs.resourceType, rid: auditLogs.resourceId, ip: auditLogs.ipAddress })
          .from(auditLogs)
          .leftJoin(userProfiles, eq(auditLogs.userId, userProfiles.id))
          .where(
            and(
              f.action ? eq(auditLogs.action, f.action) : undefined,
              f.resourceType ? eq(auditLogs.resourceType, f.resourceType) : undefined,
              f.q ? ilike(userProfiles.fullName, likePattern(f.q)) : undefined,
              f.from ? gte(auditLogs.createdAt, new Date(f.from)) : undefined,
              f.to ? lte(auditLogs.createdAt, new Date(f.to)) : undefined,
            ),
          )
          .orderBy(desc(auditLogs.createdAt))
          .limit(10_000),
      );
      data = rows.map((r) => [r.at.toISOString(), r.name, r.action, r.type, r.rid, r.ip]);
      // Hanya peran berizin audit.view yang lolos RLS; baris kosong dari non-admin tidak dicatat sebagai ekspor.
      if (data.length) await logAudit({ userId: user.id, action: "EXPORT", resourceType: "audit_logs", meta: { rows: data.length } });
    }
    const csv = toCsv(["waktu", "pengguna", "aksi", "sumber_daya", "id_sumber_daya", "ip"], data);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="audit-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}

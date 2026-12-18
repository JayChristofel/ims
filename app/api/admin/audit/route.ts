import { and, desc, eq, gte, ilike, lt, lte } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { auditLogs, userProfiles } from "@/drizzle/schema";
import { badRequest } from "@/lib/auth/api";
import { json, likePattern, secured } from "@/lib/api";
import { withRls } from "@/lib/db";
import type { AuditPageDto, AuditRowDto } from "@/lib/domain";
import { isUiPreview, previewAudit } from "@/lib/preview";
import { auditQuery } from "@/lib/validation";

const PAGE = 50;

export function GET(request: NextRequest) {
  return secured({ perm: "audit.view" }, async (user) => {
    const q = auditQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!q.success) return badRequest("Parameter tidak valid.");
    const f = q.data;
    if (isUiPreview()) return json(previewAudit(f.action, f.q));

    // RLS (audit_admin_read) membatasi ke peran berizin audit.view; lainnya mendapat 0 baris.
    const rows = await withRls(user.id, (tx) =>
      tx
        .select({
          id: auditLogs.id,
          createdAt: auditLogs.createdAt,
          userId: auditLogs.userId,
          userName: userProfiles.fullName,
          action: auditLogs.action,
          resourceType: auditLogs.resourceType,
          resourceId: auditLogs.resourceId,
          ipAddress: auditLogs.ipAddress,
        })
        .from(auditLogs)
        .leftJoin(userProfiles, eq(auditLogs.userId, userProfiles.id))
        .where(
          and(
            f.action ? eq(auditLogs.action, f.action) : undefined,
            f.resourceType ? eq(auditLogs.resourceType, f.resourceType) : undefined,
            f.q ? ilike(userProfiles.fullName, likePattern(f.q)) : undefined,
            f.from ? gte(auditLogs.createdAt, new Date(f.from)) : undefined,
            f.to ? lte(auditLogs.createdAt, new Date(f.to)) : undefined,
            f.before ? lt(auditLogs.createdAt, new Date(f.before)) : undefined,
          ),
        )
        .orderBy(desc(auditLogs.createdAt))
        .limit(PAGE + 1),
    );
    const page = rows.slice(0, PAGE);
    const body: AuditPageDto = {
      rows: page.map((r): AuditRowDto => ({ ...r, createdAt: r.createdAt.toISOString() })),
      nextBefore: rows.length > PAGE ? page[page.length - 1].createdAt.toISOString() : null,
    };
    return json(body);
  });
}

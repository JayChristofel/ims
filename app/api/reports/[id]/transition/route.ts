import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { dailyReports } from "@/drizzle/schema";
import { badRequest, notFoundJson } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { logAudit } from "@/lib/auth/audit";
import { withRls } from "@/lib/db";
import { ALLOWED_TRANSITIONS } from "@/lib/reports";
import { clearanceNum } from "@/lib/domain";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUiPreview } from "@/lib/preview";
import { reportTransition } from "@/lib/validation";

/** Draft → Review → Approved → Distributed. Persetujuan/distribusi hanya commander & super_admin (dipaksa oleh trigger DB). */
export function POST(request: NextRequest, ctx: RouteContext<"/api/reports/[id]/transition">) {
  return secured({ write: true }, async (user) => {
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
    const parsed = reportTransition.safeParse(await readJson(request));
    if (!parsed.success) return badRequest("Status tujuan tidak valid.");
    const to = parsed.data.to;

    const result = await withRls(user.id, async (tx) => {
      const [cur] = await tx.select().from(dailyReports).where(eq(dailyReports.id, id));
      if (!cur) return null;
      if (!ALLOWED_TRANSITIONS[cur.status].includes(to)) return { ok: false as const, error: `Transisi ${cur.status} → ${to} tidak diizinkan.` };
      await tx.update(dailyReports).set({ status: to }).where(eq(dailyReports.id, id));
      return { ok: true as const, front: cur.front, classification: cur.classification, reportDate: cur.reportDate };
    });
    if (!result) return notFoundJson();
    if (!result.ok) return badRequest(result.error);

    await logAudit({ userId: user.id, action: "UPDATE", resourceType: "daily_reports", resourceId: id, meta: { transition: to } });

    if (to === "distributed" && !isUiPreview()) await notifyRecipients(id, result.front, result.classification, result.reportDate, user.id);
    return json({ id, status: to });
  });
}

/** Notifikasi hanya ke user aktif yang berhak membaca (front diizinkan & clearance cukup), via service role. */
async function notifyRecipients(reportId: string, front: string, classification: Parameters<typeof clearanceNum>[0], date: string, actorId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin.from("user_profiles").select("id, role, clearance, front_access").eq("is_active", true);
  if (error || !data) {
    console.error("[notify] gagal memuat penerima", error?.message);
    return;
  }
  const need = clearanceNum(classification);
  const rows = data
    .filter((u) => u.id !== actorId && clearanceNum(u.clearance as typeof classification) >= need && (u.role === "super_admin" || u.role === "commander" || (u.front_access as string[]).includes(front)))
    .map((u) => ({ user_id: u.id, title: `Laporan harian ${date} (${front}) didistribusikan`, body: `Klasifikasi: ${classification}`, link: `/dashboard/reporting/${front}?report=${reportId}` }));
  if (rows.length) {
    const { error: e2 } = await admin.from("notifications").insert(rows);
    if (e2) console.error("[notify] insert gagal", e2.message);
  }
}

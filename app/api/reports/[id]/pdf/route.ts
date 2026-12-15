import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { dailyReports } from "@/drizzle/schema";
import { badRequest, notFoundJson } from "@/lib/auth/api";
import { secured } from "@/lib/api";
import { logAudit } from "@/lib/auth/audit";
import { withRls } from "@/lib/db";
import { CLASSIFICATION_META, FRONT_META, FRONTS, REPORT_STATUS_META } from "@/lib/domain";
import { renderPdf } from "@/lib/pdf";
import { isUiPreview, previewReportDetail, PREVIEW_USER } from "@/lib/preview";
import { toReportDto } from "@/lib/reports";
import { createAdminClient } from "@/lib/supabase/admin";

export function GET(_r: NextRequest, ctx: RouteContext<"/api/reports/[id]/pdf">) {
  return secured({}, async (user) => {
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");

    let report = null as ReturnType<typeof toReportDto> | null;
    if (isUiPreview()) {
      for (const f of FRONTS) report ??= previewReportDetail(f, id);
    } else {
      const [row] = await withRls(user.id, (tx) => tx.select().from(dailyReports).where(eq(dailyReports.id, id)));
      report = row ? toReportDto(row) : null;
    }
    if (!report) return notFoundJson();

    // Watermark memuat identitas pengekspor + waktu → bisa dilacak bila bocor.
    let who = PREVIEW_USER.email;
    if (!isUiPreview()) {
      const { data } = await createAdminClient().from("user_profiles").select("full_name").eq("id", user.id).single();
      who = data?.full_name ?? user.id.slice(0, 8);
    }
    const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
    const cls = CLASSIFICATION_META[report.classification].label;

    const pdf = await renderPdf({
      title: `Laporan Harian — ${FRONT_META[report.front].label}`,
      subtitle: `Tanggal ${report.reportDate} · Status ${REPORT_STATUS_META[report.status].label}`,
      classificationLabel: cls,
      sections: [
        { heading: "Ringkasan", text: report.summary ?? "" },
        { heading: "Isi Laporan", text: report.content },
      ],
      watermark: `${cls.toUpperCase()} · ${who}`,
      footer: `LENSA IMS · diekspor oleh ${who} · ${stamp} UTC · dilarang disebarluaskan`,
    });

    await logAudit({ userId: user.id, action: "EXPORT", resourceType: "daily_reports", resourceId: id, meta: { format: "pdf" } });

    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="laporan-${report.front}-${report.reportDate}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}

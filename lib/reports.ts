import "server-only";
import type { dailyReports } from "@/drizzle/schema";
import type { Front, ReportDto, ReportStatus } from "@/lib/domain";

type Row = typeof dailyReports.$inferSelect;

export const contentKey = (front: Front) =>
  (front === "politik" ? "contentPolitik" : front === "bersenjata" ? "contentBersenjata" : "contentClandestine") as
    | "contentPolitik"
    | "contentBersenjata"
    | "contentClandestine";

export function toReportDto(r: Row): ReportDto {
  return {
    id: r.id,
    reportDate: r.reportDate,
    front: r.front,
    classification: r.classification,
    status: r.status as ReportStatus,
    content: r[contentKey(r.front)] ?? "",
    summary: r.summary,
    approvedAt: r.approvedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

/** Alur status yang sah; dipaksa juga di DB oleh trigger guard_report_status. */
export const ALLOWED_TRANSITIONS: Record<ReportStatus, ReportStatus[]> = {
  draft: ["review"],
  review: ["draft", "approved"],
  approved: ["distributed"],
  distributed: [],
};

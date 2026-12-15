import type { NextRequest } from "next/server";
import { badRequest } from "@/lib/auth/api";
import { json, notMigrated, secured } from "@/lib/api";
import { isUiPreview } from "@/lib/preview";
import { previewKpi } from "@/lib/preview-api";
import { kpiQuery, periodQuery } from "@/lib/validation";

/** KPI pelaporan: jumlah laporan & jumlah diteruskan per klaster tim (dokumen §2.9). Produksi: fungsi kpi_laporan(). */
export function GET(request: NextRequest) {
  return secured({}, async () => {
    const params = Object.fromEntries(request.nextUrl.searchParams);
    if (!periodQuery.safeParse(params).success || !kpiQuery.safeParse(params).success) return badRequest("Parameter periode/cakupan tidak valid.");
    if (!isUiPreview()) return notMigrated();
    const body = previewKpi(params);
    return body ? json(body) : badRequest("Parameter periode/cakupan tidak valid.");
  });
}

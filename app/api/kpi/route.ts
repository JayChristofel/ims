import type { NextRequest } from "next/server";
import { badRequest } from "@/lib/auth/api";
import { json, secured } from "@/lib/api";
import { withRls } from "@/lib/db";
import { loadKpi } from "@/lib/panel-data";
import { isUiPreview } from "@/lib/preview";
import { previewKpi } from "@/lib/preview-api";
import { kpiQuery, periodQuery } from "@/lib/validation";

/** KPI pelaporan: jumlah laporan & jumlah diteruskan per klaster tim (dokumen §2.9). Angka tunduk pada RLS pemanggil. */
export function GET(request: NextRequest) {
  return secured({ perm: ["dashboard.view", "reporting.view"] }, async (user) => {
    const params = Object.fromEntries(request.nextUrl.searchParams);
    if (!periodQuery.safeParse(params).success || !kpiQuery.safeParse(params).success) return badRequest("Parameter periode/cakupan tidak valid.");
    const body = isUiPreview() ? previewKpi(params) : await withRls(user.id, (tx) => loadKpi(tx, params));
    return body ? json(body) : badRequest("Parameter periode/cakupan tidak valid.");
  });
}

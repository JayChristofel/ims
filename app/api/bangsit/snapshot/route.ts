import type { NextRequest } from "next/server";
import { badRequest } from "@/lib/auth/api";
import { json, secured } from "@/lib/api";
import { withRls } from "@/lib/db";
import { FRONTS, TEAM_CLUSTERS } from "@/lib/domain";
import { addDays, opsDate } from "@/lib/metrics";
import { loadBangsitSnapshot } from "@/lib/panel-data";
import { targetScopes } from "@/lib/targets";
import { isUiPreview } from "@/lib/preview";
import { previewBangsitSnapshot } from "@/lib/preview-api";
import { kpiQuery, periodQuery } from "@/lib/validation";

/** Susun snapshot Bangsit untuk periode & cakupan tertentu (angka dibekukan saat disimpan). */
export function GET(request: NextRequest) {
  return secured({ perm: "bangsit.view" }, async (user) => {
    const params = Object.fromEntries(request.nextUrl.searchParams);
    const period = periodQuery.safeParse(params);
    const scope = kpiQuery.safeParse(params);
    if (!period.success || !scope.success) return badRequest("Parameter periode/cakupan tidak valid.");
    if (!isUiPreview()) {
      const to = period.data.to ?? opsDate(new Date());
      const from = period.data.from ?? addDays(to, -((period.data.days ?? 7) - 1));
      const input = { from, to, fronts: scope.data.fronts ?? [...FRONTS], clusters: scope.data.clusters ?? [...TEAM_CLUSTERS], scoped: targetScopes(params) };
      return json((await withRls(user.id, (tx) => loadBangsitSnapshot(tx, input))).snapshot);
    }
    const body = previewBangsitSnapshot(params);
    return body ? json(body) : badRequest("Parameter periode/cakupan tidak valid.");
  });
}

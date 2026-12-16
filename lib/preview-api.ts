/**
 * Data fiktif "siap saji" untuk mode UI — dipakai bersama oleh Route Handler (bila dipanggil)
 * dan oleh lapisan mock di browser (lib/mock-api.ts), sehingga keduanya selalu menghasilkan angka yang sama.
 * Murni: tanpa DB, tanpa API server, aman diimpor di client.
 */
import { filterIncidents, filterLaphar, filterWaypoints, type Scope } from "@/lib/targets";
import { buildBangsitSnapshot } from "@/lib/bangsit";
import { CLASSIFICATION_META, FRONTS, FRONT_META, REPORT_STATUS_META, SOURCES, TEAM_CLUSTERS } from "@/lib/domain";
import type { BangsitSnapshotDto, Front, IntelOverview, KpiDto, ReportDto, Source } from "@/lib/domain";
import { addDays, dailySeries, kpiRows, lastDays, opsDate, withPrevious } from "@/lib/metrics";
import type { PdfInput } from "@/lib/pdf-render";
import { PREVIEW_USER, previewEntries, previewNetwork, previewReportDetail, previewWaypoints } from "@/lib/preview";
import { previewIncidents, previewLaphar } from "@/lib/preview-rev12";
import { kpiQuery, periodQuery } from "@/lib/validation";

export const PREVIEW_FRONT_COUNTS: Record<Front, number> = { politik: 5, bersenjata: 3, clandestine: 2 };

export function previewIntelOverview(front: Front, sources: readonly Source[], q: string): IntelOverview {
  const all = previewEntries(front);
  const bySource = Object.fromEntries(SOURCES.map((s) => [s, all.filter((e) => e.source === s).length])) as Record<Source, number>;
  const needle = q.toLowerCase();
  const entries = all.filter((e) => sources.includes(e.source) && (!needle || e.title.toLowerCase().includes(needle)));
  return {
    stats: {
      entries: all.length,
      entriesLast24h: all.filter((e) => Date.now() - Date.parse(e.created_at) < 86_400_000).length,
      nodes: previewNetwork(front).nodes.length,
      waypoints: previewWaypoints(front).length,
      pendingReports: 2,
      bySource,
    },
    entries,
  };
}

/** Cakupan sasaran per front dari parameter `targets` (JSON). */
function targetScopes(params: Record<string, string>): Partial<Record<Front, Scope>> {
  try {
    return JSON.parse(params.targets ?? "{}") as Partial<Record<Front, Scope>>;
  } catch {
    return {};
  }
}
const narrow = <T,>(list: T, scope: Scope | undefined, filter: (list: T, scope: Scope) => T) => (scope ? filter(list, scope) : list);

/** null = parameter tidak valid. */
export function previewKpi(params: Record<string, string>): KpiDto | null {
  const period = periodQuery.safeParse(params);
  const scope = kpiQuery.safeParse(params);
  if (!period.success || !scope.success) return null;
  const today = opsDate(new Date());
  const p = period.data.from && period.data.to ? withPrevious(period.data.from, period.data.to) : lastDays(period.data.days ?? 30, today);
  const fronts = scope.data.fronts ?? [...FRONTS];
  const clusters = scope.data.clusters ?? [...TEAM_CLUSTERS];
  const scoped = targetScopes(params);
  const items = fronts.flatMap((f) => narrow(previewLaphar(f, today), scoped[f], filterLaphar)).filter((i) => clusters.includes(i.teamCluster));
  return { ...p, rows: kpiRows(items, p.from, p.to, clusters), prev: kpiRows(items, p.prevFrom, p.prevTo, clusters), daily: dailySeries(items, p.from, p.to) };
}

/** null = parameter tidak valid. */
export function previewBangsitSnapshot(params: Record<string, string>): BangsitSnapshotDto | null {
  const period = periodQuery.safeParse(params);
  const scope = kpiQuery.safeParse(params);
  if (!period.success || !scope.success) return null;
  const today = opsDate(new Date());
  const to = period.data.to ?? today;
  const from = period.data.from ?? addDays(to, -((period.data.days ?? 7) - 1));
  const fronts = scope.data.fronts ?? [...FRONTS];
  const scoped = targetScopes(params);
  return buildBangsitSnapshot({
    from,
    to,
    fronts,
    clusters: scope.data.clusters ?? [...TEAM_CLUSTERS],
    laphar: fronts.flatMap((f) => narrow(previewLaphar(f, today), scoped[f], filterLaphar)),
    incidents: fronts.flatMap((f) => narrow(previewIncidents(f, today), scoped[f], filterIncidents)),
    networks: fronts.map((f) => previewNetwork(f)),
    waypoints: fronts.flatMap((f) => narrow(previewWaypoints(f), scoped[f], filterWaypoints)),
    actors: Object.fromEntries(Object.entries(scoped).map(([f, s]) => [f, s.ids])),
  });
}

export function findPreviewReport(id: string) {
  for (const f of FRONTS) {
    const d = previewReportDetail(f, id);
    if (d) return d;
  }
  return null;
}

/** Isi PDF laporan harian (watermark memuat identitas pengekspor + waktu). */
export function reportPdfInput(report: ReportDto, who: string): PdfInput {
  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  const cls = CLASSIFICATION_META[report.classification].label;
  return {
    title: `Laporan Harian — ${FRONT_META[report.front].label}`,
    subtitle: `Tanggal ${report.reportDate} · Status ${REPORT_STATUS_META[report.status].label}`,
    classificationLabel: cls,
    sections: [
      { heading: "Ringkasan", text: report.summary ?? "" },
      { heading: "Isi Laporan", text: report.content },
    ],
    watermark: `${cls.toUpperCase()} · ${who}`,
    footer: `LENSA IMS · diekspor oleh ${who} · ${stamp} UTC · dilarang disebarluaskan`,
  };
}

export const PREVIEW_EXPORTER = PREVIEW_USER.email;

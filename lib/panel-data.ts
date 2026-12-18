import "server-only";
import { and, desc, eq, gte, inArray, lt, lte } from "drizzle-orm";
import { intelEntries, lapharItems, movementWaypoints, networkEdges, networkNodes, securityIncidents } from "@/drizzle/schema";
import { buildBangsitSnapshot } from "@/lib/bangsit";
import type { Tx } from "@/lib/db";
import { CLASSIFICATIONS, FRONTS, TEAM_CLUSTERS } from "@/lib/domain";
import type { BangsitSnapshotDto, Classification, Front, KpiDto, LapharItemDto, NetworkGraphDto, SecurityIncidentDto, TeamCluster, WaypointDto } from "@/lib/domain";
import { addDays, dailySeries, kpiRows, lastDays, opsDate, withPrevious } from "@/lib/metrics";
import { filterIncidents, filterLaphar, filterWaypoints, narrow, targetScopes, type Scope } from "@/lib/targets";
import { kpiQuery, periodQuery, type LapharCreateInput } from "@/lib/validation";

/** Pembacaan data panel dari database. Selalu dipanggil di dalam withRls → hanya baris yang boleh dibaca user. */

const LIST_LIMIT = 5000;

export const toLapharDto = (r: typeof lapharItems.$inferSelect): LapharItemDto => ({
  id: r.id,
  reportDate: r.reportDate,
  front: r.front,
  teamCluster: r.teamCluster,
  officerCode: r.officerCode,
  informant: r.informant,
  keyFigure: r.keyFigure,
  substancePrimary: r.substancePrimary,
  substances: r.substances,
  substanceNote: r.substanceNote,
  summary: r.summary,
  remarks: r.remarks,
  locationName: r.locationName,
  source: r.source,
  classification: r.classification,
  status: r.status,
  forwardedAt: r.forwardedAt?.toISOString() ?? null,
  forwardedTo: r.forwardedTo,
  createdAt: r.createdAt.toISOString(),
});

export const toIncidentDto = (r: typeof securityIncidents.$inferSelect): SecurityIncidentDto => ({
  id: r.id,
  occurredAt: r.occurredAt.toISOString(),
  front: r.front,
  teamCluster: r.teamCluster,
  locationName: r.locationName,
  district: r.district,
  regency: r.regency,
  province: r.province,
  latitude: r.latitude,
  longitude: r.longitude,
  perpetrator: r.perpetrator,
  method: r.method,
  methodNote: r.methodNote,
  victimsMigrant: r.victimsMigrant,
  victimsOap: r.victimsOap,
  victimsSecurity: r.victimsSecurity,
  chronology: r.chronology,
  source: r.source,
  classification: r.classification,
  lapharItemId: r.lapharItemId,
});

/** Nilai INSERT butir laporan. teamCluster hanya pengisi: trigger set_team_cluster menetapkannya dari profil pembuat. */
export const lapharValues = ({ submit, ...v }: LapharCreateInput, userId: string): typeof lapharItems.$inferInsert => ({
  ...v,
  teamCluster: v.source,
  status: submit ? "submitted" : "draft",
  createdBy: userId,
});

export const NO_TEAM_MESSAGE = "Akun Anda belum punya tim. Minta administrator mengisinya di Manajemen User.";

export async function listLaphar(tx: Tx, front: Front): Promise<LapharItemDto[]> {
  const rows = await tx.select().from(lapharItems).where(eq(lapharItems.front, front)).orderBy(desc(lapharItems.reportDate), desc(lapharItems.createdAt)).limit(LIST_LIMIT);
  return rows.map(toLapharDto);
}

export async function listIncidents(tx: Tx, front: Front): Promise<SecurityIncidentDto[]> {
  const rows = await tx.select().from(securityIncidents).where(eq(securityIncidents.front, front)).orderBy(desc(securityIncidents.occurredAt)).limit(LIST_LIMIT);
  return rows.map(toIncidentDto);
}

export async function loadNetwork(tx: Tx, front: Front): Promise<NetworkGraphDto> {
  const nodes = await tx
    .select({
      id: networkNodes.id,
      front: networkNodes.front,
      nodeType: networkNodes.nodeType,
      label: networkNodes.label,
      description: networkNodes.description,
      positionX: networkNodes.positionX,
      positionY: networkNodes.positionY,
      createdAt: networkNodes.createdAt,
      classification: networkNodes.classification,
      source: intelEntries.source,
      reliability: intelEntries.reliability,
      infoQuality: intelEntries.infoQuality,
    })
    .from(networkNodes)
    .innerJoin(intelEntries, eq(networkNodes.intelEntryId, intelEntries.id))
    .where(eq(networkNodes.front, front))
    .orderBy(desc(networkNodes.createdAt));

  const edges = await tx
    .select({
      id: networkEdges.id,
      front: networkEdges.front,
      sourceNode: networkEdges.sourceNode,
      targetNode: networkEdges.targetNode,
      edgeType: networkEdges.edgeType,
      label: networkEdges.label,
      weight: networkEdges.weight,
      evidence: networkEdges.evidence,
      classification: networkEdges.classification,
      source: intelEntries.source,
      reliability: intelEntries.reliability,
      infoQuality: intelEntries.infoQuality,
    })
    .from(networkEdges)
    .innerJoin(intelEntries, eq(networkEdges.intelEntryId, intelEntries.id))
    .where(eq(networkEdges.front, front));

  return { nodes: nodes.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() })), edges };
}

/** Jejak terbaru per front, urut waktu naik. */
export async function loadWaypoints(tx: Tx, front: Front): Promise<WaypointDto[]> {
  const rows = await tx
    .select({
      id: movementWaypoints.id,
      front: movementWaypoints.front,
      entityId: movementWaypoints.entityId,
      entityLabel: networkNodes.label,
      latitude: movementWaypoints.latitude,
      longitude: movementWaypoints.longitude,
      altitude: movementWaypoints.altitude,
      timestamp: movementWaypoints.timestamp,
      description: movementWaypoints.description,
      evidenceUrl: movementWaypoints.evidenceUrl,
      source: movementWaypoints.source,
      classification: movementWaypoints.classification,
      reliability: intelEntries.reliability,
      infoQuality: intelEntries.infoQuality,
    })
    .from(movementWaypoints)
    .leftJoin(networkNodes, eq(movementWaypoints.entityId, networkNodes.id))
    .leftJoin(intelEntries, eq(movementWaypoints.intelEntryId, intelEntries.id))
    .where(eq(movementWaypoints.front, front))
    .orderBy(desc(movementWaypoints.timestamp))
    .limit(LIST_LIMIT);
  return rows.reverse().map((r) => ({ ...r, timestamp: r.timestamp.toISOString() }));
}

const lapharBetween = async (tx: Tx, fronts: Front[], from: string, to: string, scoped: Partial<Record<Front, Scope>>) => {
  const rows = await tx.select().from(lapharItems).where(and(inArray(lapharItems.front, fronts), gte(lapharItems.reportDate, from), lte(lapharItems.reportDate, to)));
  const all = rows.map(toLapharDto);
  return fronts.flatMap((f) => narrow(all.filter((i) => i.front === f), scoped[f], filterLaphar));
};

/** KPI pelaporan (§2.9). null = parameter tidak valid. */
export async function loadKpi(tx: Tx, params: Record<string, string>): Promise<KpiDto | null> {
  const period = periodQuery.safeParse(params);
  const scope = kpiQuery.safeParse(params);
  if (!period.success || !scope.success) return null;
  const p = period.data.from && period.data.to ? withPrevious(period.data.from, period.data.to) : lastDays(period.data.days ?? 30, opsDate(new Date()));
  const clusters = scope.data.clusters ?? [...TEAM_CLUSTERS];
  const items = (await lapharBetween(tx, scope.data.fronts ?? [...FRONTS], p.prevFrom, p.to, targetScopes(params))).filter((i) => clusters.includes(i.teamCluster));
  return { ...p, rows: kpiRows(items, p.from, p.to, clusters), prev: kpiRows(items, p.prevFrom, p.prevTo, clusters), daily: dailySeries(items, p.from, p.to) };
}

/** Snapshot Bangsit + klasifikasi tertinggi dari data yang dipakai (minimal Rahasia). */
export async function loadBangsitSnapshot(
  tx: Tx,
  input: { from: string; to: string; fronts: Front[]; clusters: TeamCluster[]; scoped?: Partial<Record<Front, Scope>> },
): Promise<{ snapshot: BangsitSnapshotDto; classification: Classification }> {
  const { from, to, fronts, clusters, scoped = {} } = input;
  const { prevFrom } = withPrevious(from, to);
  // Tren memuat 12 bulan terakhir; dilebihkan beberapa hari agar batas zona waktu tidak memotong data.
  const yearAgo = addDays(to, -370);
  const since = new Date(`${addDays(prevFrom < yearAgo ? prevFrom : yearAgo, -1)}T00:00:00Z`);

  const laphar = await lapharBetween(tx, fronts, prevFrom, to, scoped);
  const incidentRows = await tx
    .select()
    .from(securityIncidents)
    .where(and(inArray(securityIncidents.front, fronts), gte(securityIncidents.occurredAt, since), lt(securityIncidents.occurredAt, new Date(`${addDays(to, 2)}T00:00:00Z`))));
  const allIncidents = incidentRows.map(toIncidentDto);
  const incidents = fronts.flatMap((f) => narrow(allIncidents.filter((i) => i.front === f), scoped[f], filterIncidents));

  const networks: NetworkGraphDto[] = [];
  const waypoints: WaypointDto[] = [];
  for (const f of fronts) {
    networks.push(await loadNetwork(tx, f));
    waypoints.push(...narrow(await loadWaypoints(tx, f), scoped[f], filterWaypoints));
  }

  const levels = [...laphar, ...incidents, ...waypoints, ...networks.flatMap((n) => [...n.nodes, ...n.edges])].map((x) => x.classification);
  const snapshot = buildBangsitSnapshot({ from, to, fronts, clusters, laphar, incidents, networks, waypoints, actors: Object.fromEntries(Object.entries(scoped).map(([f, s]) => [f, s.ids])) });
  return { snapshot, classification: CLASSIFICATIONS[levels.includes("sangat_rahasia") ? 3 : 2] };
}

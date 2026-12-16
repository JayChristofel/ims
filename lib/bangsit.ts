/**
 * Penyusun snapshot Bangsit (Bangun Situasi) dari data panel — fungsi murni (dokumen §2.3, §2.10).
 * Snapshot dibekukan saat disusun agar angka PDF tidak berubah ketika data berubah kemudian.
 */
import type { BangsitSnapshotDto, Front, LapharItemDto, NetworkGraphDto, SecurityIncidentDto, TeamCluster, WaypointDto } from "@/lib/domain";
import { LAPHAR_SUBSTANCES } from "@/lib/domain";
import { powerScores } from "@/lib/graph";
import { byRegency, incidentsBetween, kpiRows, monthlyIncidents, monthRange, peakDay, substanceCounts, victimTotals, withPrevious } from "@/lib/metrics";

export interface BangsitInput {
  from: string;
  to: string;
  fronts: Front[];
  clusters: TeamCluster[];
  laphar: LapharItemDto[];
  incidents: SecurityIncidentDto[];
  networks: NetworkGraphDto[];
  waypoints: WaypointDto[];
  now?: Date;
  /** Batasi daftar aktor pada node terpilih (per front); front tanpa entri tidak dibatasi. */
  actors?: Partial<Record<Front, string[]>>;
}

/** 12 bulan terakhir sampai bulan akhir periode (untuk tren & pembanding tahun lalu). */
function last12Months(to: string): string[] {
  const [y, m] = to.split("-").map(Number);
  const startY = m === 12 ? y : y - 1;
  const startM = m === 12 ? 1 : m + 1;
  return monthRange(`${startY}-${String(startM).padStart(2, "0")}`, to.slice(0, 7));
}

export function buildBangsitSnapshot(input: BangsitInput): BangsitSnapshotDto {
  const p = withPrevious(input.from, input.to);
  const fronts = new Set(input.fronts);
  const laphar = input.laphar.filter((i) => fronts.has(i.front) && input.clusters.includes(i.teamCluster));
  const incidents = input.incidents.filter((i) => fronts.has(i.front));

  const cur = incidentsBetween(incidents, p.from, p.to);
  const prev = incidentsBetween(incidents, p.prevFrom, p.prevTo);

  const inCur = laphar.filter((i) => i.reportDate >= p.from && i.reportDate <= p.to && i.status !== "draft");
  const inPrev = laphar.filter((i) => i.reportDate >= p.prevFrom && i.reportDate <= p.prevTo && i.status !== "draft");
  const sc = substanceCounts(inCur), sp = substanceCounts(inPrev);

  const top: BangsitSnapshotDto["topEntities"] = [];
  for (const g of input.networks) {
    const scores = powerScores(g.nodes.map((n) => n.id), g.edges);
    // Aktor = orang & organisasi; lokasi/peristiwa/aset tidak dihitung sebagai aktor.
    for (const n of g.nodes) if (fronts.has(n.front) && (n.nodeType === "person" || n.nodeType === "organization") && (input.actors?.[n.front]?.includes(n.id) ?? true)) top.push({ label: n.label, front: n.front, nodeType: n.nodeType, score: Math.round((scores.get(n.id) ?? 0) * 100) / 100 });
  }
  top.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));

  return {
    generatedAt: (input.now ?? new Date()).toISOString(),
    ...p,
    fronts: input.fronts,
    clusters: input.clusters,
    kpi: { rows: kpiRows(laphar, p.from, p.to, input.clusters), prev: kpiRows(laphar, p.prevFrom, p.prevTo, input.clusters) },
    incidents: {
      total: cur.length,
      prevTotal: prev.length,
      victims: victimTotals(cur),
      prevVictims: victimTotals(prev),
      monthly: monthlyIncidents(incidents, last12Months(p.to)),
      byRegency: byRegency(cur).slice(0, 6),
      peakDay: peakDay(cur),
    },
    substances: LAPHAR_SUBSTANCES.map((s) => ({ substance: s, count: sc[s], prevCount: sp[s] })),
    topEntities: top.slice(0, 6),
    recentMovements: input.waypoints
      .filter((w) => fronts.has(w.front) && w.entityLabel)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 6)
      .map((w) => ({ person: w.entityLabel ?? "—", front: w.front, timestamp: w.timestamp, description: w.description })),
  };
}

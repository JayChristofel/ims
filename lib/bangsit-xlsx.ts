import { FRONT_META, SUBSTANCE_META, TEAM_CLUSTER_META, VICTIM_META, type BangsitSnapshotDto } from "@/lib/domain";
import { pctDelta } from "@/lib/metrics";
import type { Sheet } from "@/lib/xlsx";

export interface BangsitNarrative { alarm: string; kesimpulan: string; insight: string }
const VICTIMS = ["migrant", "oap", "security"] as const;
const delta = (now: number, before: number) => {
  const d = pctDelta(now, before);
  return d === null ? "—" : `${d >= 0 ? "+" : ""}${d}%`;
};

/** Lembar kerja Bangsit: isi yang sama dengan paparan di layar, satu sheet per bagian. */
export function bangsitSheets(s: BangsitSnapshotDto, meta: { title: string; narrative: BangsitNarrative; exporter: string; exportedAt: string; targets: string[] }): Sheet[] {
  const inc = s.incidents;
  return [
    {
      name: "Ringkasan", widths: [26, 100], boldRows: [0],
      rows: [
        [meta.title],
        ["Klasifikasi", "RAHASIA"],
        ["Periode", `${s.from} s.d. ${s.to}`],
        ["Pembanding", `${s.prevFrom} s.d. ${s.prevTo}`],
        ["Front", s.fronts.map((f) => FRONT_META[f].label).join(", ")],
        ["Tim", s.clusters.map((c) => TEAM_CLUSTER_META[c].label).join(", ")],
        ["Filter sasaran", meta.targets.join(", ") || "Semua"],
        ["Diekspor", `${meta.exporter} · ${meta.exportedAt}`],
        [],
        ["Alarm Intelijen", meta.narrative.alarm],
        ["Kesimpulan", meta.narrative.kesimpulan],
        ["Insight / rekomendasi", meta.narrative.insight],
      ],
    },
    {
      name: "Aksi Gangguan", widths: [28, 14, 14, 10],
      rows: [
        ["Indikator", "Periode ini", "Pembanding", "Δ"],
        ["Jumlah aksi", inc.total, inc.prevTotal, delta(inc.total, inc.prevTotal)],
        ...VICTIMS.map((k) => [`Korban ${VICTIM_META[k].short}`, inc.victims[k], inc.prevVictims[k], delta(inc.victims[k], inc.prevVictims[k])]),
      ],
    },
    { name: "Wilayah", widths: [28, 10, 10], rows: [["Kabupaten", "Aksi", "Korban"], ...inc.byRegency.map((r) => [r.regency, r.count, r.victims])] },
    {
      name: "Tren Bulanan", widths: [12, 10, 16, 12, 12],
      rows: [["Bulan", "Aksi", ...VICTIMS.map((k) => `Korban ${VICTIM_META[k].short}`)], ...inc.monthly.map((m) => [m.month, m.count, ...VICTIMS.map((k) => m.victims[k])])],
    },
    { name: "Substansi", widths: [30, 14, 14, 10], rows: [["Substansi", "Periode ini", "Pembanding", "Δ"], ...s.substances.map((r) => [SUBSTANCE_META[r.substance].label, r.count, r.prevCount, delta(r.count, r.prevCount)])] },
    {
      name: "KPI Tim", widths: [18, 10, 14, 12, 18],
      rows: [
        ["Tim", "Laporan", "Diteruskan", "Rasio (%)", "Laporan lalu"],
        ...s.kpi.rows.map((r) => [r.teamCluster ? TEAM_CLUSTER_META[r.teamCluster].label : "Total", r.total, r.forwarded, r.ratio, s.kpi.prev.find((p) => p.teamCluster === r.teamCluster)?.total ?? 0]),
      ],
    },
    { name: "Aktor", widths: [32, 18, 22, 16], rows: [["Aktor", "Jenis", "Front", "Skor pengaruh"], ...s.topEntities.map((e) => [e.label, e.nodeType === "person" ? "Perorangan" : "Organisasi", FRONT_META[e.front].label, e.score])] },
    { name: "Pergerakan", widths: [30, 22, 26, 60], rows: [["Orang", "Front", "Waktu", "Keterangan"], ...s.recentMovements.map((m) => [m.person, FRONT_META[m.front].label, new Date(m.timestamp).toLocaleString("id-ID"), m.description])] },
  ];
}

/**
 * Perhitungan KPI pelaporan & agregasi Aksi Gangguan Keamanan (rev 1.2).
 * Fungsi murni tanpa I/O — dipakai Route Handler (data pratinjau) dan diuji unit.
 * Definisi mengikuti dokumen §2.9: laporan = butir laporan harian ber-status ≠ draft; diteruskan = forwardedAt terisi.
 */
import {
  LAPHAR_SUBSTANCES,
  TEAM_CLUSTERS,
  type KpiRow,
  type LapharItemDto,
  type LapharSubstance,
  type SecurityIncidentDto,
  type TeamCluster,
  type VictimTotals,
} from "@/lib/domain";

/** Zona waktu acuan periode (usulan dokumen §2.9; menunggu konfirmasi §2.10 no. 6). */
/** Browser memakai zona perangkat pengguna (undefined). Di server (tanpa perangkat) dipakai WIT, zona wilayah operasi. */
export const OPS_TZ = typeof window === "undefined" ? "Asia/Jayapura" : undefined;

const ymdFmt = new Intl.DateTimeFormat("en-CA", { timeZone: OPS_TZ, year: "numeric", month: "2-digit", day: "2-digit" });

/** Tanggal kalender (YYYY-MM-DD) di zona waktu operasi. */
export const opsDate = (d: Date | string): string => ymdFmt.format(typeof d === "string" ? new Date(d) : d);

/** Geser tanggal YYYY-MM-DD sejumlah hari (aritmetika kalender, bebas zona waktu). */
export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/** Jumlah hari inklusif antara dua tanggal YYYY-MM-DD. */
export function spanDays(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

export interface Period { from: string; to: string; prevFrom: string; prevTo: string }

/** Periode [from, to] beserta periode pembanding dengan panjang sama tepat sebelumnya. */
export function withPrevious(from: string, to: string): Period {
  const n = spanDays(from, to);
  return { from, to, prevFrom: addDays(from, -n), prevTo: addDays(from, -1) };
}

/** Periode N hari terakhir yang berakhir pada `end` (inklusif). */
export const lastDays = (days: number, end: string): Period => withPrevious(addDays(end, -(days - 1)), end);

const inRange = (ymd: string, from: string, to: string) => ymd >= from && ymd <= to;

function row(items: LapharItemDto[], teamCluster: TeamCluster | null): KpiRow {
  const submitted = items.filter((i) => i.status !== "draft");
  const total = submitted.length;
  const forwarded = items.filter((i) => i.forwardedAt !== null).length;
  return { teamCluster, total, forwarded, ratio: total ? Math.round((forwarded / total) * 1000) / 10 : null };
}

/** KPI per klaster + baris total (teamCluster null) — setara `kpi_laporan()` dengan ROLLUP. */
export function kpiRows(items: LapharItemDto[], from: string, to: string, clusters: readonly TeamCluster[] = TEAM_CLUSTERS): KpiRow[] {
  const scoped = items.filter((i) => inRange(i.reportDate, from, to) && clusters.includes(i.teamCluster));
  return [...clusters.map((c) => row(scoped.filter((i) => i.teamCluster === c), c)), row(scoped, null)];
}

export const totalRow = (rows: KpiRow[]): KpiRow => rows.find((r) => r.teamCluster === null) ?? { teamCluster: null, total: 0, forwarded: 0, ratio: null };

/** Seri harian (jumlah & diteruskan) untuk sparkline. */
export function dailySeries(items: LapharItemDto[], from: string, to: string) {
  const out: { date: string; total: number; forwarded: number }[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push({ date: d, total: 0, forwarded: 0 });
  const idx = new Map(out.map((x, i) => [x.date, i]));
  for (const it of items) {
    const i = idx.get(it.reportDate);
    if (i === undefined || it.status === "draft") continue;
    out[i].total++;
    if (it.forwardedAt) out[i].forwarded++;
  }
  return out;
}

/** Perubahan persen terhadap periode sebelumnya; null bila pembanding nol. */
export function pctDelta(cur: number, prev: number): number | null {
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

/** Hitungan per klaster substansi. `primaryOnly` = jumlah sama dengan total butir (dokumen §2.8). */
export function substanceCounts(items: LapharItemDto[], primaryOnly = true): Record<LapharSubstance, number> {
  const out = Object.fromEntries(LAPHAR_SUBSTANCES.map((s) => [s, 0])) as Record<LapharSubstance, number>;
  for (const it of items) {
    if (primaryOnly) out[it.substancePrimary]++;
    else for (const s of new Set(it.substances)) out[s]++;
  }
  return out;
}

/* ───────── Aksi Gangguan Keamanan ───────── */

export const victimsOf = (i: SecurityIncidentDto): VictimTotals => ({ security: i.victimsSecurity, migrant: i.victimsMigrant, oap: i.victimsOap });
export const sumVictims = (v: VictimTotals) => v.security + v.migrant + v.oap;

export function victimTotals(list: SecurityIncidentDto[]): VictimTotals {
  return list.reduce((a, i) => ({ security: a.security + i.victimsSecurity, migrant: a.migrant + i.victimsMigrant, oap: a.oap + i.victimsOap }), { security: 0, migrant: 0, oap: 0 });
}

export const incidentDate = (i: SecurityIncidentDto) => opsDate(i.occurredAt);

export function incidentsBetween(list: SecurityIncidentDto[], from: string, to: string) {
  return list.filter((i) => inRange(incidentDate(i), from, to));
}

/** Daftar bulan YYYY-MM dari `fromMonth` sampai `toMonth` (inklusif). */
export function monthRange(fromMonth: string, toMonth: string): string[] {
  const out: string[] = [];
  let [y, m] = fromMonth.split("-").map(Number);
  const [ty, tm] = toMonth.split("-").map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return out;
}

/** Agregat per bulan (zona waktu operasi) — setara view v_incident_monthly. Bulan tanpa kejadian tetap muncul (nol). */
export function monthlyIncidents(list: SecurityIncidentDto[], months: string[]) {
  const map = new Map(months.map((m) => [m, { month: m, count: 0, victims: { security: 0, migrant: 0, oap: 0 } as VictimTotals }]));
  for (const i of list) {
    const b = map.get(incidentDate(i).slice(0, 7));
    if (!b) continue;
    b.count++;
    b.victims.security += i.victimsSecurity;
    b.victims.migrant += i.victimsMigrant;
    b.victims.oap += i.victimsOap;
  }
  return [...map.values()];
}

/** Sebaran per kabupaten, urut jumlah aksi menurun. */
export function byRegency(list: SecurityIncidentDto[]) {
  const map = new Map<string, { regency: string; count: number; victims: number }>();
  for (const i of list) {
    const b = map.get(i.regency) ?? { regency: i.regency, count: 0, victims: 0 };
    b.count++;
    b.victims += sumVictims(victimsOf(i));
    map.set(i.regency, b);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.victims - a.victims || a.regency.localeCompare(b.regency));
}

/** Hari dengan kejadian terbanyak (lonjakan). */
export function peakDay(list: SecurityIncidentDto[]): { date: string; count: number } | null {
  const map = new Map<string, number>();
  for (const i of list) map.set(incidentDate(i), (map.get(incidentDate(i)) ?? 0) + 1);
  let best: { date: string; count: number } | null = null;
  for (const [date, count] of map) if (!best || count > best.count || (count === best.count && date > best.date)) best = { date, count };
  return best;
}

export interface OfficerRow { officerCode: string; teamCluster: TeamCluster; total: number; forwarded: number }

/** Produktivitas personil pelapor pada rentang tanggal (draft tidak dihitung), terbanyak dulu. */
export function officerRanking(items: LapharItemDto[], from: string, to: string): OfficerRow[] {
  const rows = new Map<string, OfficerRow>();
  for (const i of items) {
    if (i.status === "draft" || !inRange(i.reportDate, from, to)) continue;
    const key = `${i.teamCluster}:${i.officerCode.trim().toUpperCase()}`;
    const row = rows.get(key) ?? { officerCode: i.officerCode.trim().toUpperCase(), teamCluster: i.teamCluster, total: 0, forwarded: 0 };
    row.total++;
    if (i.status === "forwarded") row.forwarded++;
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.total - a.total || b.forwarded - a.forwarded || a.officerCode.localeCompare(b.officerCode));
}

/** Nama pelaku disamakan tanpa beda huruf besar/kecil dan spasi ganda agar jumlah aksinya tidak terpecah. */
export const perpetratorKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

/** Jumlah aksi & korban per pelaku, terbanyak dulu. */
export function byPerpetrator(list: SecurityIncidentDto[]) {
  const rows = new Map<string, { key: string; perpetrator: string; count: number; victims: number }>();
  for (const i of list) {
    const key = perpetratorKey(i.perpetrator);
    const row = rows.get(key) ?? { key, perpetrator: i.perpetrator.trim(), count: 0, victims: 0 };
    row.count++;
    row.victims += i.victimsSecurity + i.victimsMigrant + i.victimsOap;
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.count - a.count || b.victims - a.victims || a.perpetrator.localeCompare(b.perpetrator));
}

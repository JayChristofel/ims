/**
 * Data fiktif mode pratinjau UI untuk fitur revisi 1.2–1.3:
 * butir laporan harian (klaster substansi & klaster tim), Aksi Gangguan Keamanan, dan Bangsit.
 * Semua nama kelompok, tokoh, sumber, dan kejadian di sini FIKTIF. Wilayah memakai nama kabupaten
 * agar peta sebaran bermakna; koordinat diacak di sekitar ibu kota kabupaten.
 * Deterministik (PRNG ber-seed) agar angka konsisten antar-permintaan.
 */
import {
  FRONTS,
  TEAM_CLUSTERS,
  type BangsitDto,
  type Classification,
  type Front,
  type IncidentMethod,
  type LapharItemDto,
  type LapharStatus,
  type LapharSubstance,
  type SecurityIncidentDto,
  type TeamCluster,
} from "@/lib/domain";
import { addDays, opsDate, OPS_TZ } from "@/lib/metrics";
import { LABELS } from "@/lib/preview";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
const pick = <T,>(r: Rand, list: readonly T[]): T => list[Math.floor(r() * list.length)];
function weighted<T extends string>(r: Rand, w: Record<T, number>): T {
  const entries = Object.entries(w) as [T, number][];
  let x = r() * entries.reduce((a, [, v]) => a + v, 0);
  for (const [k, v] of entries) if ((x -= v) < 0) return k;
  return entries[entries.length - 1][0];
}
/** UUID v4 yang valid (varian 8xxx) agar lolos validasi z.uuid() pada Route Handler. */
const uid = (ns: number, n: number) => `00000000-0000-4000-8${String(ns).padStart(3, "0")}-${String(n).padStart(12, "0")}`;
const FRONT_SEED: Record<Front, number> = { politik: 11, bersenjata: 23, clandestine: 37 };

/* ───────── Butir laporan harian ───────── */

const PLACES = ["Kampung Wamo", "Kampung Seli", "Kampung Doga", "Kampung Yalim", "Kampung Ewer", "Kampung Tomi"];
const TOWNS = ["Dekai", "Ilaga", "Timika", "Sugapa", "Wamena", "Kenyam"];
/** Pelaku & tokoh memakai nama yang sama dengan Peta Jaringan agar filter sasaran prioritas menemukannya. */
const groupsOf = (front: Front): string[] => [...LABELS[front].orgs, ...(front === "bersenjata" ? ["Pok Elang Hitam", "Pok Rajawali", "Pok Kasuari"] : [])];
const INFORMANTS = [
  "Simpatisan kelompok (S-07)",
  "Warga kampung (S-12)",
  "Tokoh agama (S-03)",
  "Pedagang pasar (S-21)",
  "Aparat kampung (S-15)",
  "Akun media sosial (OS-4)",
  "Intersep (SG-2)",
];
/** Kode personil pelapor per tim (fiktif). */
const OFFICERS: Record<TeamCluster, string[]> = {
  tim_1: ["AP", "DM"], tim_2: ["HS", "LN"], tim_3: ["RW", "SY"], tim_4: ["FA", "GP"], tim_5: ["JM", "NK"],
  timsus: ["BW", "RK", "TS"], bantek: ["YH", "IK"],
};
const TEAM_WEIGHT: Record<TeamCluster, number> = { tim_1: 14, tim_2: 13, tim_3: 11, tim_4: 10, tim_5: 9, timsus: 25, bantek: 18 };

const SUBSTANCE_WEIGHT: Record<Front, Record<LapharSubstance, number>> = {
  bersenjata: { pergerakan: 25, konsolidasi: 15, pengadaan_senamu: 12, bahan_makanan: 10, pendanaan: 8, aksi_gangguan: 18, provokasi_media: 7, lainnya: 5 },
  politik: { pergerakan: 10, konsolidasi: 30, pengadaan_senamu: 2, bahan_makanan: 5, pendanaan: 15, aksi_gangguan: 5, provokasi_media: 28, lainnya: 5 },
  clandestine: { pergerakan: 20, konsolidasi: 15, pengadaan_senamu: 15, bahan_makanan: 8, pendanaan: 25, aksi_gangguan: 4, provokasi_media: 8, lainnya: 5 },
};

function summaryFor(r: Rand, s: LapharSubstance, front: Front): string {
  const g = pick(r, groupsOf(front)), p = pick(r, PLACES), p2 = pick(r, PLACES.filter((x) => x !== p)), t = pick(r, TOWNS), f = pick(r, LABELS[front].people);
  switch (s) {
    case "pergerakan":
      return `${g} (pimpinan ${f}) terpantau berada di sekitar ${p} dan merencanakan untuk bergeser ke ${p2}.`;
    case "konsolidasi":
      return `Pertemuan tertutup ±${8 + Math.floor(r() * 30)} orang dipimpin ${f} di ${p}, membahas rencana kegiatan kelompok menjelang hari besar.`;
    case "pengadaan_senamu":
      return `Informasi upaya pembelian amunisi melalui perantara di ${t}; transaksi direncanakan dalam pekan ini.`;
    case "bahan_makanan":
      return `Pengumpulan bahan makanan (beras, gula, mi instan) dari warga ${p} untuk kebutuhan ${g}.`;
    case "pendanaan":
      return `Pungutan kepada pedagang di pasar ${t} dengan dalih iuran perjuangan; dana disetor melalui ${f}.`;
    case "aksi_gangguan":
      return `Penembakan terhadap kendaraan pengangkut di ruas jalan ${t}–${p}; pelaku diduga dari ${g}.`;
    case "provokasi_media":
      return `Unggahan video ajakan aksi oleh akun yang terafiliasi ${g}, dibagikan ulang ±${(5 + Math.floor(r() * 40)) * 100} kali.`;
    default:
      return `Kegiatan kemasyarakatan di ${p} dihadiri tokoh ${f}; tidak ada indikasi kerawanan.`;
  }
}

const lapharCache = new Map<string, LapharItemDto[]>();

/** ±210 butir laporan harian per front selama 120 hari terakhir (zona waktu operasi). */
/** Jam fiktif dibaca sebagai waktu perangkat; di server/uji dipakai WIT agar tanggalnya selaras dengan opsDate. */
const ZONE = OPS_TZ ? "+09:00" : "";

export function previewLaphar(front: Front, today = opsDate(new Date())): LapharItemDto[] {
  const key = `${front}:${today}`;
  const hit = lapharCache.get(key);
  if (hit) return hit;
  const r = mulberry32(FRONT_SEED[front] * 101);
  const items: LapharItemDto[] = [];
  for (let i = 0; i < 210; i++) {
    const offset = Math.floor(120 * Math.pow(r(), 1.35));
    const reportDate = addDays(today, -offset);
    const teamCluster = weighted<TeamCluster>(r, TEAM_WEIGHT);
    const primary = teamCluster === "bantek" && r() < 0.4 ? "provokasi_media" : weighted(r, SUBSTANCE_WEIGHT[front]);
    const second = r() < 0.25 ? weighted(r, SUBSTANCE_WEIGHT[front]) : null;
    const substances: LapharSubstance[] = second && second !== primary ? [primary, second] : [primary];
    const draftP = offset <= 1 ? 0.3 : 0.06;
    let status: LapharStatus = r() < draftP ? "draft" : "submitted";
    let forwardedAt: string | null = null, forwardedTo: string | null = null;
    if (status === "submitted" && r() < (offset <= 2 ? 0.25 : 0.66)) {
      status = "forwarded";
      forwardedAt = new Date(Date.parse(`${reportDate}T09:00:00${ZONE}`) + Math.floor(r() * 30) * 3_600_000).toISOString();
      forwardedTo = pick(r, ["Pimpinan Satgas", "Komando Atas", "Distribusi laporan harian"]);
    }
    items.push({
      id: uid(200 + FRONTS.indexOf(front), i + 1),
      reportDate,
      front,
      teamCluster,
      officerCode: pick(r, OFFICERS[teamCluster]),
      informant: r() < 0.9 ? pick(r, INFORMANTS) : null,
      keyFigure: r() < 0.8 ? (r() < 0.5 ? pick(r, LABELS[front].people) : pick(r, groupsOf(front))) : null,
      substancePrimary: primary,
      substances,
      substanceNote: substances.includes("lainnya") ? "Kegiatan sosial, dicatat untuk konteks." : null,
      summary: summaryFor(r, primary, front),
      remarks: r() < 0.2 ? pick(r, ["Perlu konfirmasi sumber kedua", "Ditindaklanjuti Timsus", "Sudah dilaporkan lisan"]) : null,
      locationName: r() < 0.7 ? pick(r, PLACES) : null,
      source: teamCluster,
      classification: weighted<Classification>(r, { biasa: 0, terbatas: 60, rahasia: 35, sangat_rahasia: 5 }),
      status,
      forwardedAt,
      forwardedTo,
      createdAt: new Date(Date.parse(`${reportDate}T07:00:00${ZONE}`) + Math.floor(r() * 10) * 3_600_000).toISOString(),
    });
  }
  items.sort((a, b) => b.reportDate.localeCompare(a.reportDate) || b.createdAt.localeCompare(a.createdAt));
  lapharCache.set(key, items);
  return items;
}

/* ───────── Aksi Gangguan Keamanan ───────── */

interface Regency { name: string; province: string; capital: string; lat: number; lng: number; w: number }
const REGENCIES: Regency[] = [
  { name: "Yahukimo", province: "Papua Pegunungan", capital: "Dekai", lat: -4.75, lng: 139.55, w: 38 },
  { name: "Puncak", province: "Papua Tengah", capital: "Ilaga", lat: -3.95, lng: 137.55, w: 12 },
  { name: "Mimika", province: "Papua Tengah", capital: "Mimika Baru", lat: -4.55, lng: 136.88, w: 10 },
  { name: "Intan Jaya", province: "Papua Tengah", capital: "Sugapa", lat: -3.75, lng: 137.05, w: 8 },
  { name: "Nduga", province: "Papua Pegunungan", capital: "Kenyam", lat: -4.45, lng: 138.3, w: 7 },
  { name: "Jayawijaya", province: "Papua Pegunungan", capital: "Wamena", lat: -4.1, lng: 138.95, w: 6 },
  { name: "Puncak Jaya", province: "Papua Tengah", capital: "Mulia", lat: -3.68, lng: 137.95, w: 6 },
  { name: "Pegunungan Bintang", province: "Papua Pegunungan", capital: "Oksibil", lat: -4.8, lng: 140.55, w: 5 },
  { name: "Lanny Jaya", province: "Papua Pegunungan", capital: "Tiom", lat: -3.95, lng: 138.4, w: 4 },
  { name: "Tolikara", province: "Papua Pegunungan", capital: "Karubaga", lat: -3.6, lng: 138.55, w: 4 },
];
const METHOD_WEIGHT: Record<IncidentMethod, number> = {
  penembakan: 35, penyerangan_senjata_tajam: 15, pembakaran: 15, penghadangan: 8, penyanderaan: 4, peledakan: 2, perusakan: 10, ancaman_intimidasi: 11, lainnya: 0,
};
const INCIDENT_COUNT: Record<Front, number> = { bersenjata: 96, politik: 14, clandestine: 10 };
const SITES = ["Ruas jalan", "Pasar", "Pos jaga", "Bandara perintis", "Kampung", "Lokasi pembangunan jalan"];

const incidentCache = new Map<string, SecurityIncidentDto[]>();

/** Kejadian sejak 1 Jan 2025 sampai hari ini, makin rapat ke 2026 + lonjakan 16–17 Agustus 2026. */
export function previewIncidents(front: Front, today = opsDate(new Date())): SecurityIncidentDto[] {
  const key = `${front}:${today}`;
  const hit = incidentCache.get(key);
  if (hit) return hit;
  const r = mulberry32(FRONT_SEED[front] * 977);
  const start = "2025-01-01";
  const totalDays = Math.max(1, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000));
  const dates: string[] = [];
  for (let i = 0; i < INCIDENT_COUNT[front]; i++) dates.push(addDays(start, Math.floor(totalDays * Math.sqrt(r()))));
  if (front === "bersenjata") for (const d of ["2026-08-16", "2026-08-16", "2026-08-17", "2026-08-17", "2026-08-17", "2025-08-17"]) if (d <= today) dates.push(d);

  const regW = Object.fromEntries(REGENCIES.map((g) => [g.name, g.w])) as Record<string, number>;
  const list = dates.map((date, i): SecurityIncidentDto => {
    const regName = weighted(r, regW);
    const reg = REGENCIES.find((g) => g.name === regName) ?? REGENCIES[0];
    const method = weighted(r, METHOD_WEIGHT);
    const later = date >= "2026-01-01";
    const harmless = method === "perusakan" || method === "ancaman_intimidasi";
    const n = (max: number, p: number) => (harmless ? 0 : Array.from({ length: max }, () => (r() < p ? 1 : 0)).reduce<number>((a, b) => a + b, 0));
    const hour = 5 + Math.floor(r() * 15);
    const team = pick(r, TEAM_CLUSTERS);
    return {
      id: uid(300 + FRONTS.indexOf(front), i + 1),
      occurredAt: new Date(Date.parse(`${date}T${String(hour).padStart(2, "0")}:${String(Math.floor(r() * 60)).padStart(2, "0")}:00${ZONE}`)).toISOString(),
      front,
      teamCluster: team,
      locationName: `${pick(r, SITES)} ${reg.capital}`,
      district: reg.capital,
      regency: reg.name,
      province: reg.province,
      latitude: Math.round((reg.lat + (r() - 0.5) * 0.36) * 1e5) / 1e5,
      longitude: Math.round((reg.lng + (r() - 0.5) * 0.36) * 1e5) / 1e5,
      perpetrator: pick(r, groupsOf(front)),
      method,
      methodNote: null,
      // Pergeseran sasaran: 2026 lebih banyak korban sipil (pendatang), korban aparat menurun.
      victimsSecurity: n(2, later ? 0.18 : 0.38),
      victimsMigrant: n(3, later ? 0.33 : 0.12),
      victimsOap: n(2, later ? 0.12 : 0.08),
      chronology: `Pukul ${String(hour).padStart(2, "0")}.00 terjadi ${method.replace(/_/g, " ")} di ${reg.capital}. Data kejadian fiktif untuk pratinjau UI.`,
      source: team,
      classification: r() < 0.8 ? "rahasia" : "sangat_rahasia",
      lapharItemId: null,
    };
  });
  list.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  incidentCache.set(key, list);
  return list;
}

/* ───────── Bangsit ───────── */

export function previewBangsitList(today = opsDate(new Date())): BangsitDto[] {
  const mk = (i: number, from: string, to: string, title: string, status: BangsitDto["status"], version: number): BangsitDto => ({
    id: uid(400, i),
    title,
    periodStart: from,
    periodEnd: to,
    status,
    version,
    classification: "rahasia",
    updatedAt: new Date(Date.parse(`${to}T18:00:00${ZONE}`)).toISOString(),
  });
  return [
    mk(3, addDays(today, -6), today, "Bangsit Mingguan — pekan berjalan", "draft", 1),
    mk(2, addDays(today, -13), addDays(today, -7), "Bangsit Mingguan — pekan lalu", "approved", 2),
    mk(1, addDays(today, -44), addDays(today, -14), "Bangsit Bulanan", "distributed", 3),
  ];
}

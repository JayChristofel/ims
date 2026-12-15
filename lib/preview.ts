/**
 * Mode pratinjau UI — melihat seluruh antarmuka tanpa Supabase/login.
 * Aktif HANYA jika UI_PREVIEW=1 dan NODE_ENV !== "production" (tidak bisa menyala di build produksi).
 * Semua data di sini fiktif.
 */
import type { CurrentUser, Front, IntelEntryRow, NetworkGraphDto, Source, WaypointDto } from "@/lib/domain";
import { FRONTS, SOURCES } from "@/lib/domain";

export const isUiPreview = (): boolean => process.env.UI_PREVIEW === "1" && process.env.NODE_ENV !== "production";

export const PREVIEW_USER: CurrentUser = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "pratinjau@lensa.local",
  fullName: "Mayor R. Pratama (Pratinjau)",
  role: "super_admin",
  clearance: "sangat_rahasia",
  frontAccess: [...FRONTS],
};

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

const LABELS: Record<Front, { people: string[]; orgs: string[]; places: string[]; events: string[]; assets: string[] }> = {
  politik: {
    people: ["Ahmad Wirawan", "Siti Rahmawati", "Bambang Hartono", "Dewi Lestari"],
    orgs: ["Koalisi Nusantara", "Yayasan Cakrawala", "Forum Pemuda Timur"],
    places: ["Hotel Merdeka", "Kantor DPD Wilayah Timur"],
    events: ["Rapat Tertutup 12/12", "Konsolidasi Koalisi"],
    assets: ["Akun Telegram @sinar_timur", "Rekening Yayasan"],
  },
  bersenjata: {
    people: ["Kapten Arif (alias Elang)", "Joko Sembada", "Rudi Pranata", "Hendra W."],
    orgs: ["Kelompok Garda Utara", "Unit Logistik Pesisir", "Sel Wilayah 7"],
    places: ["Gudang Pelabuhan B", "Pos Pengamatan Bukit 12"],
    events: ["Konvoi Logistik 14/12", "Latihan Malam Sektor 3"],
    assets: ["Truk Hino B 9921 XX", "Cache Senjata Ringan"],
  },
  clandestine: {
    people: ["Kurir 'Tikus'", "Maya Anggraini", "Operator Sandi 4", "Pak Haji S."],
    orgs: ["PT Cangkang Samudra", "Jaringan Kurir Barat", "Sel Tidur Delta"],
    places: ["Safe House Kemang", "Titik Drop Stasiun"],
    events: ["Transfer Lintas Batas", "Pertemuan Kurir"],
    assets: ["Frekuensi 7.215 MHz", "Rumah Aman #3"],
  },
};

const sourceAt = (i: number): Source => SOURCES[i % SOURCES.length];

export function previewNetwork(front: Front): NetworkGraphDto {
  const L = LABELS[front];
  const base = FRONTS.indexOf(front) * 100;
  const spec: [string, "person" | "organization" | "location" | "event" | "asset"][] = [
    ...L.people.map((l) => [l, "person"] as [string, "person"]),
    ...L.orgs.map((l) => [l, "organization"] as [string, "organization"]),
    ...L.places.map((l) => [l, "location"] as [string, "location"]),
    ...L.events.map((l) => [l, "event"] as [string, "event"]),
    ...L.assets.map((l) => [l, "asset"] as [string, "asset"]),
  ];
  const nodes = spec.map(([label, nodeType], i) => ({
    id: uid(base + i + 1),
    front,
    nodeType,
    label,
    description: `Entitas fiktif untuk pratinjau UI (${nodeType}).`,
    positionX: null,
    positionY: null,
    createdAt: ago(48 - i),
    source: sourceAt(i),
    classification: (i % 4 === 0 ? "rahasia" : "terbatas") as "rahasia" | "terbatas",
    reliability: (["A", "B", "C"] as const)[i % 3],
    infoQuality: (["1", "2", "3"] as const)[i % 3],
  }));
  const n = (i: number) => nodes[i % nodes.length].id;
  const types = ["affiliation", "communication", "financial", "kinship", "command"] as const;
  // Dua komponen terhubung + satu node terisolasi → klaster & node tunggal terlihat.
  const pairs: [number, number][] = [[0, 4], [1, 4], [2, 5], [3, 5], [4, 7], [5, 7], [0, 1], [2, 3], [7, 8], [8, 9], [9, 10], [10, 11], [8, 11], [9, 12]];
  const edges = pairs.map(([a, b], i) => ({
    id: uid(base + 50 + i),
    front,
    sourceNode: n(a),
    targetNode: n(b),
    edgeType: types[i % types.length],
    label: i % 3 === 0 ? "diduga" : null,
    weight: 1,
    evidence: null,
    source: sourceAt(i + 1),
    classification: "terbatas" as const,
    reliability: "B" as const,
    infoQuality: "2" as const,
  }));
  return { nodes, edges };
}

const POINTS: [number, number][] = [
  [-6.2088, 106.8456], [-6.3, 107.1], [-6.55, 107.45], [-6.9, 107.6], [-7.25, 109.2],
  [-7.8, 110.36], [-7.55, 110.8], [-7.3, 112.7], [-7.98, 112.63], [-8.65, 115.2],
];

export function previewWaypoints(front: Front): WaypointDto[] {
  const net = previewNetwork(front);
  const persons = net.nodes.filter((x) => x.nodeType === "person");
  const base = FRONTS.indexOf(front) * 100 + 70;
  const jitter = FRONTS.indexOf(front) * 0.35;
  return POINTS.map(([lat, lng], i) => {
    const ent = persons[i % 2 === 0 ? 0 : 1];
    return {
      id: uid(base + i),
      front,
      entityId: ent.id,
      entityLabel: ent.label,
      latitude: lat + jitter,
      longitude: lng + jitter,
      altitude: null,
      timestamp: ago((POINTS.length - i) * 6),
      description: `Titik pergerakan fiktif #${i + 1}.`,
      evidenceUrl: i === 3 ? "https://example.com/bukti" : null,
      source: i % 2 === 0 ? "surveilans_udara" : "men_on_street",
      classification: "terbatas",
      reliability: "B",
      infoQuality: "2",
    };
  });
}

export function previewEntries(front: Front): IntelEntryRow[] {
  const titles = [
    "Pertemuan tertutup tokoh di lokasi tidak resmi",
    "Lonjakan narasi disinformasi di kanal regional",
    "Intersep komunikasi satelit delegasi",
    "Pergerakan konvoi 4 kendaraan di koridor utara",
    "Laporan pos pengamatan: aktivitas malam hari",
    "Transaksi lintas batas melalui perusahaan cangkang",
    "Frekuensi radio terenkripsi terdeteksi di pesisir",
    "Rapat koordinasi lintas unit — tindak lanjut",
  ];
  const panels = ["network_map", "movement", "profiling", "reporting"] as const;
  return titles.map((title, i) => ({
    id: uid(FRONTS.indexOf(front) * 100 + 90 + i),
    panel: panels[i % 4],
    front,
    source: sourceAt(i),
    classification: (["terbatas", "rahasia", "biasa", "sangat_rahasia"] as const)[i % 4],
    reliability: (["A", "B", "C"] as const)[i % 3],
    info_quality: (["1", "2", "3"] as const)[i % 3],
    title,
    created_at: ago(i * 3 + 1),
  }));
}

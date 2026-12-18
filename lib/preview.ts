/**
 * Mode pratinjau UI — melihat seluruh antarmuka tanpa Supabase/login.
 * Aktif secara default; dimatikan dengan LENSA_BACKEND=1 (auth, Supabase, DB, Storage nyata).
 * Semua data di sini fiktif.
 */
import { ALL_PERMISSIONS } from "@/lib/access";
import { opsDate } from "@/lib/metrics";
import type { CurrentUser, Front, IntelEntryRow, NetworkGraphDto, Source, WaypointDto } from "@/lib/domain";
import type { ProfileDetailDto, ProfileDto, ReportDetailDto, ReportDto } from "@/lib/domain";
import type { AdminUserDto, AuditActionName, AuditPageDto, NotificationDto } from "@/lib/domain";
import { FRONTS, NEEDS_COMPLETION_TAG, SOURCES } from "@/lib/domain";

/** UI-only adalah DEFAULT: tanpa env apa pun, tanpa login/Supabase. Backend nyata baru aktif bila LENSA_BACKEND=1. */
export const isUiPreview = (): boolean => process.env.LENSA_BACKEND !== "1";

export const PREVIEW_USER: CurrentUser = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "pratinjau@lensa.local",
  fullName: "Mayor R. Pratama (Pratinjau)",
  roleId: "super_admin",
  allFronts: true,
  crossTeam: true,
  manageAll: true,
  roleLabel: "Super Admin",
  permissions: ALL_PERMISSIONS,
  clearance: "sangat_rahasia",
  frontAccess: [...FRONTS],
  teamCluster: null,
};

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

export const LABELS: Record<Front, { people: string[]; orgs: string[]; places: string[]; events: string[]; assets: string[] }> = {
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

/** Jalur fiktif per orang (rev 1.3: Mapping Pergerakan per orang). Orang ke-4 sengaja tanpa jalur. */
const TRACKS: [number, number][][] = [
  [[-6.2088, 106.8456], [-6.3, 107.1], [-6.55, 107.45], [-6.9, 107.6], [-7.25, 109.2], [-7.8, 110.36]],
  [[-7.25, 112.75], [-7.6, 113.2], [-7.9, 113.8], [-8.2, 114.37], [-8.65, 115.2]],
  [[-6.91, 107.61], [-6.73, 108.55], [-6.87, 109.13], [-6.98, 110.42]],
];

export function previewWaypoints(front: Front): WaypointDto[] {
  const net = previewNetwork(front);
  const persons = net.nodes.filter((x) => x.nodeType === "person");
  const base = FRONTS.indexOf(front) * 100 + 70;
  const jitter = FRONTS.indexOf(front) * 0.35;
  let k = 0;
  return TRACKS.flatMap((track, t) =>
    track.map(([lat, lng], i): WaypointDto => {
      const ent = persons[t];
      const n = k++;
      return {
        id: uid(base + n),
        front,
        entityId: ent.id,
        entityLabel: ent.label,
        latitude: lat + jitter,
        longitude: lng + jitter,
        altitude: null,
        timestamp: ago((track.length - i) * 9 + t * 3),
        description: `Titik pergerakan fiktif ${ent.label} #${i + 1}.`,
        evidenceUrl: n === 3 ? "https://example.com/bukti" : null,
        source: i % 2 === 0 ? "bantek" : "tim_1",
        classification: "terbatas",
        reliability: "B",
        infoQuality: "2",
      };
    }),
  );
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

/* ───────── Phase 3 fixtures ───────── */

/**
 * Foto sampel untuk mode UI: siluet SVG sintetis (bukan foto orang sungguhan), variasi warna per indeks.
 * Di mode backend foto berasal dari unggahan (lib/photo.ts).
 */
export function samplePortrait(seed: number): string {
  const hue = (seed * 47 + 190) % 360;
  const hair = seed % 3;
  const hairPath = [
    "M38 50c0-16 10-25 22-25s22 9 22 25c-4-7-12-11-22-11s-18 4-22 11z",
    "M36 54c-2-20 9-30 24-30s26 10 24 30c-3-10-9-14-14-15-6 4-17 4-24 0-5 2-8 7-10 15z",
    "M40 46c2-13 10-19 20-19s18 6 20 19c-6-5-13-7-20-7s-14 2-20 7z",
  ][hair];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 35% 22%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 40% 9%)"/></linearGradient><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 18% 62%)"/><stop offset="1" stop-color="hsl(${hue} 14% 40%)"/></linearGradient></defs><rect width="120" height="120" fill="url(#b)"/><circle cx="60" cy="52" r="20" fill="url(#s)"/><path d="${hairPath}" fill="hsl(${hue} 20% 16%)"/><path d="M22 120c2-24 18-38 38-38s36 14 38 38z" fill="url(#s)"/><path d="M50 84l10 14 10-14" fill="none" stroke="hsl(${hue} 20% 22%)" stroke-width="3"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function previewProfiles(front: Front): ProfileDto[] {
  const net = previewNetwork(front);
  const threat = ["critical", "high", "medium", "low"] as const;
  return net.nodes
    .filter((n) => n.nodeType === "person" || n.nodeType === "organization")
    .map((n, i) => (i === 3 ? stubProfile(front, n, i) : {
      id: uid(FRONTS.indexOf(front) * 100 + 30 + i),
      nodeId: n.id,
      front,
      classification: n.classification,
      fullName: n.label,
      aliases: i % 2 === 0 ? [`"${n.label.split(" ")[0]}"`, "Pak Lurah"] : [],
      photoUrl: n.nodeType === "person" && i % 5 !== 4 ? samplePortrait(FRONTS.indexOf(front) * 10 + i) : null,
      bio: `Profil fiktif untuk pratinjau UI. ${n.label} terpantau aktif pada jaringan ${front}. Pola aktivitas: pertemuan tertutup, komunikasi terenkripsi, dan pergerakan antarkota.`,
      threatLevel: threat[i % 4],
      affiliations: [{ name: "Koalisi Nusantara", role: "Anggota inti" }, { name: "Yayasan Cakrawala" }],
      timeline: [
        { date: "2026-12-14", at: new Date("2026-12-14T19:30:00").toISOString(), latitude: -6.2615, longitude: 106.8106, text: "Terpantau menghadiri pertemuan tertutup di lokasi tidak resmi." },
        { date: "2026-12-10", text: "Komunikasi satelit diintersep, 3 kontak baru teridentifikasi." },
        { date: "2026-11-28", text: "Perjalanan lintas provinsi dengan 2 pengawal." },
      ],
      tags: ["prioritas", front],
      createdAt: ago(200 - i),
      updatedAt: ago(5 + i),
    }));
}

/** Profil ringkas hasil "Tambah Orang Baru" di Mapping Pergerakan: belum lengkap, belum ada jalur. */
function stubProfile(front: Front, n: NetworkGraphDto["nodes"][number], i: number): ProfileDto {
  return {
    id: uid(FRONTS.indexOf(front) * 100 + 30 + i),
    nodeId: n.id,
    front,
    classification: n.classification,
    fullName: n.label,
    aliases: [],
    bio: null,
    photoUrl: null,
    threatLevel: "medium",
    affiliations: [],
    timeline: [],
    tags: [NEEDS_COMPLETION_TAG],
    createdAt: ago(30),
    updatedAt: ago(30),
  };
}

export function previewProfileDetail(front: Front, id: string): ProfileDetailDto | null {
  const p = previewProfiles(front).find((x) => x.id === id);
  if (!p) return null;
  const net = previewNetwork(front);
  const connections = net.edges
    .filter((e) => e.sourceNode === p.nodeId || e.targetNode === p.nodeId)
    .map((e) => {
      const out = e.sourceNode === p.nodeId;
      const other = net.nodes.find((n) => n.id === (out ? e.targetNode : e.sourceNode));
      return other ? { nodeId: other.id, label: other.label, nodeType: other.nodeType, edgeType: e.edgeType, direction: (out ? "out" : "in") as "out" | "in" } : null;
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);
  return { ...p, connections, waypointCount: previewWaypoints(front).filter((w) => w.entityId === p.nodeId).length };
}

const REPORT_TEXT: Record<Front, string> = {
  politik: "1. Pertemuan tertutup tokoh koalisi di Hotel Merdeka (12/12), 14 peserta.\n2. Lonjakan narasi disinformasi di kanal regional timur.\n3. Intersep komunikasi delegasi: pembahasan konsolidasi dukungan.\n\nAssessment: eskalasi retorika meningkat; pantau 48 jam ke depan.",
  bersenjata: "1. Konvoi 4 kendaraan terpantau di koridor utara (14/12), menuju Gudang Pelabuhan B.\n2. Pos pengamatan Bukit 12 melaporkan aktivitas malam hari.\n\nAssessment: indikasi persiapan logistik; rekomendasi penambahan pengamatan udara.",
  clandestine: "1. Transfer lintas batas via PT Cangkang Samudra, nilai tidak teridentifikasi.\n2. Frekuensi 7.215 MHz aktif di pesisir, enkripsi tidak dikenal.\n\nAssessment: jaringan kurir barat masih aktif; perlu verifikasi safe house Kemang.",
};

export function previewReports(front: Front): ReportDto[] {
  const statuses = ["review", "draft", "distributed", "approved"] as const;
  return statuses.map((status, i) => ({
    id: uid(FRONTS.indexOf(front) * 100 + 10 + i),
    reportDate: opsDate(new Date(Date.now() - i * 86_400_000)),
    front,
    classification: "rahasia",
    status,
    content: REPORT_TEXT[front],
    summary: `Ringkasan harian front ${front} — situasi terkendali dengan sejumlah indikator yang perlu dipantau.`,
    approvedAt: status === "approved" || status === "distributed" ? ago(i * 24) : null,
    createdAt: ago(i * 24 + 6),
    updatedAt: ago(i * 24 + 1),
  }));
}

export function previewReportDetail(front: Front, id: string): ReportDetailDto | null {
  const r = previewReports(front).find((x) => x.id === id);
  if (!r) return null;
  return {
    ...r,
    versions: [3, 2, 1].map((v) => ({ version: v, createdAt: ago(v * 2), status: v === 3 ? r.status : "draft", content: v === 1 ? "Draft awal…" : r.content, summary: r.summary })),
  };
}

/* ───────── Phase 4 fixtures ───────── */

export function previewAudit(action?: AuditActionName, q?: string): AuditPageDto {
  const names = ["Mayor R. Pratama", "Siti Analis", "Budi Lapangan", "Kol. Hendra (Komandan)"];
  const acts: AuditActionName[] = ["LOGIN", "READ", "CREATE", "UPDATE", "EXPORT", "DELETE", "LOGOUT"];
  const types = ["auth", "network_nodes", "movement_waypoints", "entity_profiles", "daily_reports", "intel_entries", "audit_logs"];
  const rows = Array.from({ length: 40 }, (_, i) => ({
    id: uid(9000 + i),
    createdAt: ago(i * 0.7),
    userId: uid(8000 + (i % 4)),
    userName: names[i % 4],
    action: acts[i % acts.length],
    resourceType: types[i % types.length],
    resourceId: i % 7 === 0 ? null : uid(7000 + i),
    ipAddress: `10.20.30.${40 + (i % 5)}`,
  })).filter((r) => (!action || r.action === action) && (!q || r.userName.toLowerCase().includes(q.toLowerCase())));
  return { rows, nextBefore: null };
}

export function previewUsers(): AdminUserDto[] {
  return [
    { id: PREVIEW_USER.id, email: PREVIEW_USER.email, fullName: PREVIEW_USER.fullName, role: "super_admin", clearance: "sangat_rahasia", frontAccess: [...FRONTS], unit: "Staf Komando", isActive: true, pending: false, teamCluster: null },
    { id: uid(8001), email: "analis@lensa.local", fullName: "Siti Analis", role: "analyst", clearance: "rahasia", frontAccess: ["politik", "clandestine"], unit: "Analisis", isActive: true, pending: false, teamCluster: "bantek" },
    { id: uid(8002), email: "lapangan@lensa.local", fullName: "Budi Lapangan", role: "field_operator", clearance: "terbatas", frontAccess: ["bersenjata"], unit: "Timsus", isActive: true, pending: false, teamCluster: "timsus" },
    { id: uid(8003), email: "komandan@lensa.local", fullName: "Kol. Hendra", role: "commander", clearance: "sangat_rahasia", frontAccess: [...FRONTS], unit: "Komando", isActive: true, pending: false, teamCluster: null },
    { id: uid(8004), email: "viewer@lensa.local", fullName: "Dewi Pengamat", role: "viewer", clearance: "biasa", frontAccess: ["politik"], unit: null, isActive: false, pending: false, teamCluster: "tim_2" },
  ];
}

export function previewNotifications(): NotificationDto[] {
  return [
    { id: uid(6001), title: "Laporan harian 2026-12-15 (politik) didistribusikan", body: "Klasifikasi: rahasia", link: "/dashboard/reporting/politik", readAt: null, createdAt: ago(1) },
    { id: uid(6002), title: "Laporan harian 2026-12-14 (bersenjata) didistribusikan", body: "Klasifikasi: terbatas", link: "/dashboard/reporting/bersenjata", readAt: ago(20), createdAt: ago(26) },
  ];
}

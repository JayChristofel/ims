/** Konstanta & tipe domain LENSA (selaras dengan enum PostgreSQL di supabase/migrations). */
import type { Permission } from "@/lib/access";

export const FRONTS = ["politik", "bersenjata", "clandestine"] as const;
export type Front = (typeof FRONTS)[number];

export const PANELS = ["network-map", "movement", "profiling", "reporting", "security-incidents"] as const;
export type Panel = (typeof PANELS)[number];

/** 7 sumber input = 7 tim pelapor. Dipakai untuk tag sumber data maupun klaster tim (KPI & produktivitas). */
export const SOURCES = ["tim_1", "tim_2", "tim_3", "tim_4", "tim_5", "timsus", "bantek"] as const;
export type Source = (typeof SOURCES)[number];

export const CLASSIFICATIONS = ["biasa", "terbatas", "rahasia", "sangat_rahasia"] as const;
export type Classification = (typeof CLASSIFICATIONS)[number];

export const ROLES = ["super_admin", "commander", "analyst", "field_operator", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const THREAT_LEVELS = ["low", "medium", "high", "critical"] as const;
export type ThreatLevel = (typeof THREAT_LEVELS)[number];

export const FRONT_META: Record<
  Front,
  { label: string; badge: string; dot: string; border: string; text: string; badgeClass: string }
> = {
  politik: {
    label: "Front Politik",
    badge: "FRONT POLITIK",
    dot: "bg-front-politik",
    border: "border-front-politik",
    text: "text-dark-politik",
    badgeClass: "bg-dark-politik-container text-dark-on-politik-container",
  },
  bersenjata: {
    label: "Front Bersenjata",
    badge: "FRONT BERSENJATA",
    dot: "bg-front-bersenjata",
    border: "border-front-bersenjata",
    text: "text-dark-bersenjata",
    badgeClass: "bg-dark-bersenjata-container text-dark-on-bersenjata-container",
  },
  clandestine: {
    label: "Front Clandestine",
    badge: "FRONT CLANDESTINE",
    dot: "bg-front-clandestine",
    border: "border-front-clandestine",
    text: "text-dark-clandestine",
    badgeClass: "bg-dark-clandestine-container text-dark-on-clandestine-container",
  },
};

export const PANEL_META: Record<Panel, { label: string; short: string; icon: string }> = {
  "network-map": { label: "1. Peta Jaringan", short: "Peta Jaringan", icon: "hub" },
  movement: { label: "2. Mapping Pergerakan", short: "Mapping Pergerakan", icon: "satellite_alt" },
  profiling: { label: "3. Anteseden / Profiling", short: "Anteseden / Profiling", icon: "folder_shared" },
  reporting: { label: "4. Pelaporan Harian", short: "Pelaporan Harian", icon: "summarize" },
  "security-incidents": { label: "5. Aksi Gangguan Keamanan", short: "Aksi Gangguan Keamanan", icon: "crisis_alert" },
};

export const SOURCE_META: Record<Source, { label: string; short: string; kind: string; icon: string }> = {
  tim_1: { label: "Tim 1", short: "TIM 1", kind: "Tim lapangan", icon: "groups" },
  tim_2: { label: "Tim 2", short: "TIM 2", kind: "Tim lapangan", icon: "groups" },
  tim_3: { label: "Tim 3", short: "TIM 3", kind: "Tim lapangan", icon: "groups" },
  tim_4: { label: "Tim 4", short: "TIM 4", kind: "Tim lapangan", icon: "groups" },
  tim_5: { label: "Tim 5", short: "TIM 5", kind: "Tim lapangan", icon: "groups" },
  timsus: { label: "Timsus", short: "TIMSUS", kind: "Tim khusus", icon: "shield_person" },
  bantek: { label: "Tim Bantek", short: "BANTEK", kind: "Bantuan teknologi", icon: "memory" },
};

/** Warna identitas tiap tim. */
export const SOURCE_COLOR: Record<Source, string> = {
  tim_1: "#60a5fa",
  tim_2: "#a78bfa",
  tim_3: "#f472b6",
  tim_4: "#fbbf24",
  tim_5: "#fb923c",
  timsus: "#22d3ee",
  bantek: "#34d399",
};

export const CLASSIFICATION_META: Record<Classification, { label: string; level: number }> = {
  biasa: { label: "Biasa", level: 1 },
  terbatas: { label: "Terbatas", level: 2 },
  rahasia: { label: "Rahasia", level: 3 },
  sangat_rahasia: { label: "Sangat Rahasia", level: 4 },
};

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: "SUPER ADMIN",
  commander: "COMMANDER",
  analyst: "ANALYST",
  field_operator: "FIELD OPERATOR",
  viewer: "VIEWER",
};

export const isFront = (v: string): v is Front => (FRONTS as readonly string[]).includes(v);
export const isPanel = (v: string): v is Panel => (PANELS as readonly string[]).includes(v);
export const isSource = (v: string): v is Source => (SOURCES as readonly string[]).includes(v);

export const clearanceNum = (c: Classification): number => CLASSIFICATION_META[c].level;

/** Baris intel_entries yang dikonsumsi UI. */
export interface IntelEntryRow {
  id: string;
  panel: "network_map" | "movement" | "profiling" | "reporting";
  front: Front;
  source: Source;
  classification: Classification;
  reliability: "A" | "B" | "C" | "D" | "E" | "F" | null;
  info_quality: "1" | "2" | "3" | "4" | "5" | "6" | null;
  title: string;
  created_at: string;
}

export interface FrontStats {
  entries: number;
  nodes: number;
  waypoints: number;
  pendingReports: number;
  entriesLast24h: number;
  bySource: Record<Source, number>;
}

export interface IntelOverview {
  stats: FrontStats;
  entries: IntelEntryRow[];
}

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  /** Id peran yang ditetapkan ("" = belum punya peran). */
  roleId: string;
  roleLabel: string;
  /** Izin efektif (lib/access). Ditegakkan di server; dipakai UI untuk menyembunyikan menu/tombol. */
  permissions: Permission[];
  /** Cakupan peran (lib/access SCOPES). */
  allFronts: boolean;
  crossTeam: boolean;
  manageAll: boolean;
  clearance: Classification;
  frontAccess: Front[];
  /** Klaster tim (rev 1.2). null = pimpinan lintas klaster. */
  teamCluster: TeamCluster | null;
}

/* ───────── DTO Phase 2 ───────── */
export interface SourceTag {
  source: Source;
  classification: Classification;
  reliability: "A" | "B" | "C" | "D" | "E" | "F" | null;
  infoQuality: "1" | "2" | "3" | "4" | "5" | "6" | null;
}

export interface NetworkNodeDto extends SourceTag {
  id: string;
  front: Front;
  nodeType: "person" | "organization" | "location" | "event" | "asset";
  label: string;
  description: string | null;
  positionX: number | null;
  positionY: number | null;
  createdAt: string;
}

export interface NetworkEdgeDto extends SourceTag {
  id: string;
  front: Front;
  sourceNode: string;
  targetNode: string;
  edgeType: "affiliation" | "communication" | "financial" | "kinship" | "command";
  label: string | null;
  weight: number;
  evidence: string | null;
}

export interface NetworkGraphDto {
  nodes: NetworkNodeDto[];
  edges: NetworkEdgeDto[];
}

export interface WaypointDto extends SourceTag {
  id: string;
  front: Front;
  entityId: string | null;
  entityLabel: string | null;
  latitude: number;
  longitude: number;
  altitude: number | null;
  timestamp: string;
  description: string | null;
  evidenceUrl: string | null;
}

/* ───────── DTO Phase 3 ───────── */
export const REPORT_STATUSES = ["draft", "review", "approved", "distributed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const THREAT_META: Record<ThreatLevel, { label: string; rank: number }> = {
  low: { label: "Rendah", rank: 1 },
  medium: { label: "Sedang", rank: 2 },
  high: { label: "Tinggi", rank: 3 },
  critical: { label: "Kritis", rank: 4 },
};

export const REPORT_STATUS_META: Record<ReportStatus, { label: string; icon: string }> = {
  draft: { label: "Draft", icon: "edit_note" },
  review: { label: "Review", icon: "rate_review" },
  approved: { label: "Disetujui", icon: "verified" },
  distributed: { label: "Terdistribusi", icon: "send" },
};

export interface ProfileAffiliation { name: string; role?: string }
/** `at` (ISO) ada bila jam diisi; koordinat selalu berpasangan. Data lama hanya punya tanggal & uraian. */
export interface ProfileTimelineItem { date: string; text: string; at?: string; latitude?: number; longitude?: number }

export interface ProfileDto {
  id: string;
  nodeId: string | null;
  front: Front;
  classification: Classification;
  fullName: string;
  aliases: string[];
  bio: string | null;
  /** Foto profil (data URL hasil unggah) atau null. */
  photoUrl: string | null;
  threatLevel: ThreatLevel;
  affiliations: ProfileAffiliation[];
  timeline: ProfileTimelineItem[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ProfileConnection {
  nodeId: string;
  label: string;
  nodeType: NetworkNodeDto["nodeType"];
  edgeType: NetworkEdgeDto["edgeType"];
  direction: "out" | "in";
}

export interface ProfileDetailDto extends ProfileDto {
  connections: ProfileConnection[];
  waypointCount: number;
}

export interface ReportDto {
  id: string;
  reportDate: string;
  front: Front;
  classification: Classification;
  status: ReportStatus;
  content: string;
  summary: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReportVersionDto {
  version: number;
  createdAt: string;
  status: ReportStatus;
  content: string;
  summary: string | null;
}

export interface ReportDetailDto extends ReportDto {
  versions: ReportVersionDto[];
}

/* ───────── DTO Phase 4 ───────── */
export const AUDIT_ACTIONS = ["CREATE", "READ", "UPDATE", "DELETE", "EXPORT", "LOGIN", "LOGOUT"] as const;
export type AuditActionName = (typeof AUDIT_ACTIONS)[number];

export interface AuditRowDto {
  id: string;
  createdAt: string;
  userId: string | null;
  userName: string | null;
  action: AuditActionName;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string | null;
}

export interface AuditPageDto {
  rows: AuditRowDto[];
  nextBefore: string | null;
}

export interface AdminUserDto {
  id: string;
  email: string | null;
  fullName: string;
  /** Id peran ("" = belum punya peran, mis. pendaftar baru). */
  role: string;
  clearance: Classification;
  frontAccess: Front[];
  unit: string | null;
  isActive: boolean;
  /** Pendaftar yang belum pernah disetujui admin. */
  pending: boolean;
  teamCluster: TeamCluster | null;
}

export interface NotificationDto {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface AttachmentDto {
  id: string;
  fileName: string;
  fileSize: number | null;
  mimeType: string | null;
  classification: Classification;
  createdAt: string;
  /** Sumber langsung (mode UI); tanpa ini isi diambil dari `/api/attachments/{id}`. */
  url?: string;
}

/* ───────── Revisi 1.2: klaster tim, laporan harian, KPI, Aksi Gangguan Keamanan, Bangsit ───────── */
export const TEAM_CLUSTERS = SOURCES;
export type TeamCluster = Source;
export const isTeamCluster = (v: string): v is TeamCluster => (TEAM_CLUSTERS as readonly string[]).includes(v);

export const TEAM_CLUSTER_META = Object.fromEntries(
  SOURCES.map((s) => [s, { ...SOURCE_META[s], hex: SOURCE_COLOR[s] }]),
) as unknown as Record<TeamCluster, { label: string; short: string; icon: string; hex: string }>;

export const LAPHAR_SUBSTANCES = [
  "pergerakan",
  "konsolidasi",
  "pengadaan_senamu",
  "bahan_makanan",
  "pendanaan",
  "aksi_gangguan",
  "provokasi_media",
  "lainnya",
] as const;
export type LapharSubstance = (typeof LAPHAR_SUBSTANCES)[number];

export const SUBSTANCE_META: Record<LapharSubstance, { label: string; short: string; icon: string; hex: string }> = {
  pergerakan: { label: "Pergerakan / Perpindahan Tempat", short: "Pergerakan", icon: "directions_walk", hex: "#38bdf8" },
  konsolidasi: { label: "Konsolidasi / Pertemuan", short: "Konsolidasi", icon: "groups", hex: "#a78bfa" },
  pengadaan_senamu: { label: "Pengadaan Senamu", short: "Senamu", icon: "swords", hex: "#f87171" },
  bahan_makanan: { label: "Bahan Makanan", short: "Bama", icon: "restaurant", hex: "#fbbf24" },
  pendanaan: { label: "Pendanaan", short: "Pendanaan", icon: "payments", hex: "#34d399" },
  aksi_gangguan: { label: "Aksi Gangguan Keamanan", short: "Aksi Gangguan", icon: "crisis_alert", hex: "#ef4444" },
  provokasi_media: { label: "Provokasi di Media", short: "Provokasi Media", icon: "campaign", hex: "#f472b6" },
  lainnya: { label: "Lainnya", short: "Lainnya", icon: "more_horiz", hex: "#94a3b8" },
};

export const LAPHAR_STATUSES = ["draft", "submitted", "forwarded"] as const;
export type LapharStatus = (typeof LAPHAR_STATUSES)[number];
export const LAPHAR_STATUS_META: Record<LapharStatus, { label: string; icon: string }> = {
  draft: { label: "Draft", icon: "edit_note" },
  submitted: { label: "Terkirim", icon: "outbox" },
  forwarded: { label: "Diteruskan", icon: "forward_to_inbox" },
};

/** Butir laporan harian (satu baris rekap laporan harian). */
export interface LapharItemDto {
  id: string;
  reportDate: string;
  front: Front;
  teamCluster: TeamCluster;
  officerCode: string;
  informant: string | null;
  keyFigure: string | null;
  substancePrimary: LapharSubstance;
  substances: LapharSubstance[];
  substanceNote: string | null;
  summary: string;
  remarks: string | null;
  locationName: string | null;
  source: Source;
  classification: Classification;
  status: LapharStatus;
  forwardedAt: string | null;
  forwardedTo: string | null;
  createdAt: string;
}

export interface KpiRow {
  /** null = total semua klaster. */
  teamCluster: TeamCluster | null;
  total: number;
  forwarded: number;
  /** Persentase diteruskan (0–100), null bila belum ada laporan. */
  ratio: number | null;
}

export interface KpiDto {
  from: string;
  to: string;
  prevFrom: string;
  prevTo: string;
  rows: KpiRow[];
  prev: KpiRow[];
  /** Jumlah laporan per hari pada periode berjalan (untuk sparkline). */
  daily: { date: string; total: number; forwarded: number }[];
}

export const INCIDENT_METHODS = [
  "penembakan",
  "penyerangan_senjata_tajam",
  "pembakaran",
  "penghadangan",
  "penyanderaan",
  "peledakan",
  "perusakan",
  "ancaman_intimidasi",
  "lainnya",
] as const;
export type IncidentMethod = (typeof INCIDENT_METHODS)[number];

export const METHOD_META: Record<IncidentMethod, { label: string; hex: string }> = {
  penembakan: { label: "Penembakan", hex: "#ef4444" },
  penyerangan_senjata_tajam: { label: "Penyerangan senjata tajam", hex: "#f97316" },
  pembakaran: { label: "Pembakaran", hex: "#facc15" },
  penghadangan: { label: "Penghadangan", hex: "#a78bfa" },
  penyanderaan: { label: "Penyanderaan", hex: "#f472b6" },
  peledakan: { label: "Peledakan", hex: "#fb7185" },
  perusakan: { label: "Perusakan", hex: "#94a3b8" },
  ancaman_intimidasi: { label: "Ancaman / intimidasi", hex: "#38bdf8" },
  lainnya: { label: "Lainnya", hex: "#64748b" },
};

/** Kategori korban: warna konsisten di semua grafik (dokumen §5.4). */
export const VICTIM_KINDS = ["security", "migrant", "oap"] as const;
export type VictimKind = (typeof VICTIM_KINDS)[number];
export const VICTIM_META: Record<VictimKind, { label: string; short: string; hex: string }> = {
  security: { label: "Korban aparat", short: "Aparat", hex: "#60a5fa" },
  migrant: { label: "Korban pendatang", short: "Pendatang", hex: "#f59e0b" },
  oap: { label: "Korban OAP", short: "OAP", hex: "#2dd4bf" },
};

export interface SecurityIncidentDto {
  id: string;
  occurredAt: string;
  front: Front;
  teamCluster: TeamCluster | null;
  locationName: string;
  district: string | null;
  regency: string;
  province: string;
  latitude: number;
  longitude: number;
  perpetrator: string;
  method: IncidentMethod;
  methodNote: string | null;
  victimsMigrant: number;
  victimsOap: number;
  victimsSecurity: number;
  chronology: string | null;
  source: Source;
  classification: Classification;
  lapharItemId: string | null;
}

export interface VictimTotals { security: number; migrant: number; oap: number }

export interface BangsitSnapshotDto {
  generatedAt: string;
  from: string;
  to: string;
  prevFrom: string;
  prevTo: string;
  fronts: Front[];
  clusters: TeamCluster[];
  kpi: { rows: KpiRow[]; prev: KpiRow[] };
  incidents: {
    total: number;
    prevTotal: number;
    victims: VictimTotals;
    prevVictims: VictimTotals;
    /** Per bulan, 12 bulan terakhir sampai akhir periode. */
    monthly: { month: string; count: number; victims: VictimTotals }[];
    byRegency: { regency: string; count: number; victims: number }[];
    peakDay: { date: string; count: number } | null;
  };
  substances: { substance: LapharSubstance; count: number; prevCount: number }[];
  topEntities: { label: string; front: Front; nodeType: NetworkNodeDto["nodeType"]; score: number }[];
  recentMovements: { person: string; front: Front; timestamp: string; description: string | null }[];
}

export interface BangsitDto {
  id: string;
  title: string;
  periodStart: string;
  periodEnd: string;
  status: ReportStatus;
  version: number;
  classification: Classification;
  updatedAt: string;
}

/** Penanda profil ringkas yang dibuat dari Mapping Pergerakan (rev 1.3) — disimpan sebagai tag sampai kolom needs_completion dimigrasikan. */
export const NEEDS_COMPLETION_TAG = "perlu-dilengkapi";

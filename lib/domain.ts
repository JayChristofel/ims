/** Konstanta & tipe domain LENSA (selaras dengan enum PostgreSQL di supabase/migrations). */

export const FRONTS = ["politik", "bersenjata", "clandestine"] as const;
export type Front = (typeof FRONTS)[number];

export const PANELS = ["network-map", "movement", "profiling", "reporting"] as const;
export type Panel = (typeof PANELS)[number];

export const SOURCES = [
  "tim_khusus",
  "men_on_street",
  "osint",
  "surveilans_udara",
  "koordinasi",
  "sigint",
] as const;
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
};

export const SOURCE_META: Record<Source, { label: string; kind: string }> = {
  tim_khusus: { label: "Tim Khusus (HUMINT)", kind: "Debrief" },
  men_on_street: { label: "Men on the Street", kind: "Lapangan" },
  osint: { label: "OSINT", kind: "Media/Web" },
  surveilans_udara: { label: "Surveilans Udara", kind: "Aerial" },
  koordinasi: { label: "Koordinasi", kind: "Rapat Unit" },
  sigint: { label: "SIGINT", kind: "Intercept" },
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
  role: Role;
  clearance: Classification;
  frontAccess: Front[];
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

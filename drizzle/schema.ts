/**
 * Cermin schema database untuk query bertipe. Sumber kebenaran DDL + RLS tetap
 * supabase/migrations/*.sql (RLS/trigger tidak dapat diekspresikan penuh di sini).
 */
import {
  bigint,
  boolean,
  integer,
  date,
  doublePrecision,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { INCIDENT_METHODS, LAPHAR_STATUSES, LAPHAR_SUBSTANCES } from "../lib/domain";

export const frontType = pgEnum("front_type", ["politik", "bersenjata", "clandestine"]);
export const sourceType = pgEnum("source_type", ["tim_1", "tim_2", "tim_3", "tim_4", "tim_5", "timsus", "bantek"]);
export const classificationLevel = pgEnum("classification_level", ["biasa", "terbatas", "rahasia", "sangat_rahasia"]);
export const nodeType = pgEnum("node_type", ["person", "organization", "location", "event", "asset"]);
export const edgeType = pgEnum("edge_type", ["affiliation", "communication", "financial", "kinship", "command"]);
export const reliabilityRating = pgEnum("reliability_rating", ["A", "B", "C", "D", "E", "F"]);
export const infoRating = pgEnum("info_rating", ["1", "2", "3", "4", "5", "6"]);

export const intelEntries = pgTable("intel_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  panel: text("panel").notNull(),
  front: frontType("front").notNull(),
  source: sourceType("source").notNull(),
  classification: classificationLevel("classification").notNull().default("terbatas"),
  reliability: reliabilityRating("reliability"),
  infoQuality: infoRating("info_quality"),
  title: text("title").notNull(),
  content: text("content"),
  metadata: jsonb("metadata").notNull().default({}),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const networkNodes = pgTable("network_nodes", {
  id: uuid("id").primaryKey().defaultRandom(),
  front: frontType("front").notNull(),
  classification: classificationLevel("classification").notNull().default("terbatas"),
  nodeType: nodeType("node_type").notNull(),
  label: text("label").notNull(),
  description: text("description"),
  photoUrl: text("photo_url"),
  properties: jsonb("properties").notNull().default({}),
  positionX: doublePrecision("position_x"),
  positionY: doublePrecision("position_y"),
  intelEntryId: uuid("intel_entry_id").references(() => intelEntries.id),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const networkEdges = pgTable("network_edges", {
  id: uuid("id").primaryKey().defaultRandom(),
  front: frontType("front").notNull(),
  classification: classificationLevel("classification").notNull().default("terbatas"),
  sourceNode: uuid("source_node").notNull().references(() => networkNodes.id, { onDelete: "cascade" }),
  targetNode: uuid("target_node").notNull().references(() => networkNodes.id, { onDelete: "cascade" }),
  edgeType: edgeType("edge_type").notNull(),
  label: text("label"),
  weight: doublePrecision("weight").notNull().default(1),
  evidence: text("evidence"),
  intelEntryId: uuid("intel_entry_id").references(() => intelEntries.id),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const movementWaypoints = pgTable("movement_waypoints", {
  id: uuid("id").primaryKey().defaultRandom(),
  front: frontType("front").notNull(),
  classification: classificationLevel("classification").notNull().default("terbatas"),
  entityId: uuid("entity_id").references(() => networkNodes.id),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  altitude: doublePrecision("altitude"),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull(),
  description: text("description"),
  source: sourceType("source").notNull(),
  evidenceUrl: text("evidence_url"),
  intelEntryId: uuid("intel_entry_id").references(() => intelEntries.id),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userRole = pgEnum("user_role", ["super_admin", "commander", "analyst", "field_operator", "viewer"]);
export const threatLevel = pgEnum("threat_level", ["low", "medium", "high", "critical"]);
export const reportStatus = pgEnum("report_status", ["draft", "review", "approved", "distributed"]);

export const userProfiles = pgTable("user_profiles", {
  id: uuid("id").primaryKey(),
  fullName: text("full_name").notNull(),
  /** Peran user (app_roles.id). null = belum punya peran (pendaftar baru). */
  role: text("role").references(() => appRoles.id, { onDelete: "restrict" }),
  clearance: classificationLevel("clearance").notNull().default("biasa"),
  frontAccess: frontType("front_access").array().notNull().default([]),
  teamCluster: sourceType("team_cluster"),
  unit: text("unit"),
  isActive: boolean("is_active").notNull().default(false),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Peran kustom + penyesuaian izin peran bawaan (system). Lihat migrasi 20261218000000. */
export const appRoles = pgTable("app_roles", {
  /** Slug terbaca (mis. analis_junior), tetap meski peran diganti nama. */
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  description: text("description").notNull().default(""),
  /** Usang: asal peran lama (migrasi). Tidak dipakai lagi. */
  baseRole: userRole("base_role"),
  /** Usang: true = berasal dari peran bawaan lama. Tidak dipakai lagi. */
  system: boolean("system").notNull().default(false),
  /** Cakupan peran (ditegakkan RLS lewat has_scope). */
  allFronts: boolean("all_fronts").notNull().default(false),
  crossTeam: boolean("cross_team").notNull().default(false),
  manageAll: boolean("manage_all").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Katalog izin (modul x aksi). Diisi migrasi; selaras dengan lib/access.ts (dijaga tests/access.test.ts). */
export const appPermissions = pgTable("app_permissions", {
  id: text("id").primaryKey(),
  module: text("module").notNull(),
  action: text("action").notNull(),
  moduleLabel: text("module_label").notNull(),
  actionLabel: text("action_label").notNull(),
  sortOrder: integer("sort_order").notNull(),
  allowedBaseRoles: userRole("allowed_base_roles").array().notNull(),
});

/** Izin per peran. Trigger guard_role_permission menolak izin di luar batas tingkat dasar. */
export const appRolePermissions = pgTable("app_role_permissions", {
  roleId: text("role_id").notNull(),
  permissionId: text("permission_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.roleId, t.permissionId] })]);

export const entityProfiles = pgTable("entity_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  nodeId: uuid("node_id").unique().references(() => networkNodes.id),
  front: frontType("front").notNull(),
  classification: classificationLevel("classification").notNull().default("terbatas"),
  fullName: text("full_name").notNull(),
  aliases: text("aliases").array(),
  bio: text("bio"),
  photoUrl: text("photo_url"),
  threatLevel: threatLevel("threat_level").notNull().default("low"),
  affiliations: jsonb("affiliations").notNull().default([]),
  timeline: jsonb("timeline").notNull().default([]),
  documents: text("documents").array(),
  tags: text("tags").array(),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dailyReports = pgTable("daily_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  reportDate: date("report_date").notNull(),
  front: frontType("front").notNull(),
  classification: classificationLevel("classification").notNull().default("terbatas"),
  status: reportStatus("status").notNull().default("draft"),
  contentPolitik: text("content_politik"),
  contentBersenjata: text("content_bersenjata"),
  contentClandestine: text("content_clandestine"),
  summary: text("summary"),
  attachments: text("attachments").array(),
  reviewedBy: uuid("reviewed_by"),
  approvedBy: uuid("approved_by"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reportVersions = pgTable("report_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  reportId: uuid("report_id").notNull().references(() => dailyReports.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  snapshot: jsonb("snapshot").notNull(),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const fileAttachments = pgTable("file_attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  resourceType: text("resource_type").notNull(),
  resourceId: uuid("resource_id").notNull(),
  fileName: text("file_name").notNull(),
  filePath: text("file_path").notNull(),
  fileSize: bigint("file_size", { mode: "number" }),
  mimeType: text("mime_type"),
  classification: classificationLevel("classification").notNull().default("terbatas"),
  front: frontType("front").notNull(),
  encIv: text("enc_iv"),
  encTag: text("enc_tag"),
  encKeyWrapped: text("enc_key_wrapped"),
  uploadedBy: uuid("uploaded_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditActionEnum = pgEnum("audit_action", ["CREATE", "READ", "UPDATE", "DELETE", "EXPORT", "LOGIN", "LOGOUT"]);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id"),
  action: auditActionEnum("action").notNull(),
  resourceType: text("resource_type").notNull(),
  resourceId: uuid("resource_id"),
  oldValue: jsonb("old_value"),
  newValue: jsonb("new_value"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  link: text("link"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ───────── Revisi 1.2 ───────── */
export const lapharSubstance = pgEnum("laphar_substance", LAPHAR_SUBSTANCES);
export const lapharStatus = pgEnum("laphar_status", LAPHAR_STATUSES);
export const incidentMethod = pgEnum("incident_method", INCIDENT_METHODS);

export const lapharItems = pgTable("laphar_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  reportDate: date("report_date").notNull(),
  front: frontType("front").notNull(),
  /** Ditimpa trigger set_team_cluster dari profil pembuat. */
  teamCluster: sourceType("team_cluster").notNull(),
  officerCode: text("officer_code").notNull(),
  informant: text("informant"),
  keyFigure: text("key_figure"),
  substancePrimary: lapharSubstance("substance_primary").notNull(),
  substances: lapharSubstance("substances").array().notNull(),
  substanceNote: text("substance_note"),
  summary: text("summary").notNull(),
  remarks: text("remarks"),
  locationName: text("location_name"),
  source: sourceType("source").notNull(),
  classification: classificationLevel("classification").notNull().default("terbatas"),
  reliability: reliabilityRating("reliability"),
  infoQuality: infoRating("info_quality"),
  status: lapharStatus("status").notNull().default("draft"),
  forwardedAt: timestamp("forwarded_at", { withTimezone: true }),
  forwardedBy: uuid("forwarded_by"),
  forwardedTo: text("forwarded_to"),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const securityIncidents = pgTable("security_incidents", {
  id: uuid("id").primaryKey().defaultRandom(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  front: frontType("front").notNull(),
  teamCluster: sourceType("team_cluster"),
  locationName: text("location_name").notNull(),
  district: text("district"),
  regency: text("regency").notNull(),
  province: text("province").notNull(),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  perpetrator: text("perpetrator").notNull(),
  method: incidentMethod("method").notNull(),
  methodNote: text("method_note"),
  victimsMigrant: integer("victims_migrant").notNull().default(0),
  victimsOap: integer("victims_oap").notNull().default(0),
  victimsSecurity: integer("victims_security").notNull().default(0),
  chronology: text("chronology"),
  source: sourceType("source").notNull(),
  classification: classificationLevel("classification").notNull().default("rahasia"),
  reliability: reliabilityRating("reliability"),
  infoQuality: infoRating("info_quality"),
  lapharItemId: uuid("laphar_item_id").unique().references(() => lapharItems.id, { onDelete: "set null" }),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const situationBriefs = pgTable("situation_briefs", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  periodStart: date("period_start").notNull(),
  periodEnd: date("period_end").notNull(),
  frontScope: frontType("front_scope").array().notNull(),
  clusterScope: sourceType("cluster_scope").array().notNull(),
  snapshot: jsonb("snapshot").notNull(),
  narrative: jsonb("narrative").notNull().default({}),
  status: reportStatus("status").notNull().default("draft"),
  version: integer("version").notNull().default(1),
  classification: classificationLevel("classification").notNull().default("rahasia"),
  approvedBy: uuid("approved_by"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

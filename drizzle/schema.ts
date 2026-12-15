/**
 * Cermin schema database untuk query bertipe. Sumber kebenaran DDL + RLS tetap
 * supabase/migrations/*.sql (RLS/trigger tidak dapat diekspresikan penuh di sini).
 */
import {
  doublePrecision,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const frontType = pgEnum("front_type", ["politik", "bersenjata", "clandestine"]);
export const sourceType = pgEnum("source_type", [
  "tim_khusus",
  "men_on_street",
  "osint",
  "surveilans_udara",
  "koordinasi",
  "sigint",
]);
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

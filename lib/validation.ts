import { z } from "zod";
import { CLASSIFICATIONS, FRONTS, SOURCES } from "@/lib/domain";

export const NODE_TYPES = ["person", "organization", "location", "event", "asset"] as const;
export const EDGE_TYPES = ["affiliation", "communication", "financial", "kinship", "command"] as const;
export type NodeType = (typeof NODE_TYPES)[number];
export type EdgeType = (typeof EDGE_TYPES)[number];

const blankToUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

/** Tag wajib setiap input (dokumen §2.4). */
export const tagSchema = z.object({
  front: z.enum(FRONTS),
  source: z.enum(SOURCES),
  classification: z.enum(CLASSIFICATIONS),
  reliability: z.preprocess(blankToUndef, z.enum(["A", "B", "C", "D", "E", "F"]).optional()),
  infoQuality: z.preprocess(blankToUndef, z.enum(["1", "2", "3", "4", "5", "6"]).optional()),
});
export type TagInput = z.infer<typeof tagSchema>;

const optText = (max: number) => z.preprocess(blankToUndef, z.string().trim().max(max).optional());

export const nodeCreateSchema = tagSchema.extend({
  nodeType: z.enum(NODE_TYPES),
  label: z.string().trim().min(1, "Label wajib diisi.").max(120),
  description: optText(2000),
});
export type NodeCreateInput = z.infer<typeof nodeCreateSchema>;

export const nodeUpdateSchema = z
  .object({
    nodeType: z.enum(NODE_TYPES),
    label: z.string().trim().min(1).max(120),
    description: optText(2000).nullable(),
    positionX: z.number().finite(),
    positionY: z.number().finite(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada perubahan.");

export const edgeCreateSchema = tagSchema
  .extend({
    sourceNode: z.uuid(),
    targetNode: z.uuid(),
    edgeType: z.enum(EDGE_TYPES),
    label: optText(120),
    weight: z.number().min(0.1).max(10).default(1),
    evidence: optText(2000),
  })
  .refine((v) => v.sourceNode !== v.targetNode, { message: "Node asal dan tujuan harus berbeda.", path: ["targetNode"] });
export type EdgeCreateInput = z.infer<typeof edgeCreateSchema>;

/** Hanya http(s) — mencegah javascript:/data: URL pada tautan bukti. */
const httpUrl = z.preprocess(
  blankToUndef,
  z
    .url()
    .max(2000)
    .refine((u) => /^https?:\/\//i.test(u), "Hanya URL http(s).")
    .optional(),
);

export const waypointCreateSchema = tagSchema.extend({
  entityId: z.preprocess(blankToUndef, z.uuid().optional()),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  altitude: z.number().finite().optional(),
  timestamp: z.iso.datetime({ offset: true }),
  description: optText(2000),
  evidenceUrl: httpUrl,
});
export type WaypointCreateInput = z.infer<typeof waypointCreateSchema>;

export const frontQuery = z.object({ front: z.enum(FRONTS) });

/* ───────── Phase 3 ───────── */
import { CLASSIFICATIONS as CLS, THREAT_LEVELS, REPORT_STATUSES } from "@/lib/domain";

const strList = (maxItems: number, maxLen: number) =>
  z.array(z.string().trim().min(1).max(maxLen)).max(maxItems).default([]);

export const profileBody = z.object({
  front: z.enum(FRONTS),
  classification: z.enum(CLS),
  fullName: z.string().trim().min(1, "Nama wajib diisi.").max(160),
  aliases: strList(20, 80),
  bio: optText(8000),
  threatLevel: z.enum(THREAT_LEVELS).default("low"),
  affiliations: z.array(z.object({ name: z.string().trim().min(1).max(160), role: optText(120) })).max(50).default([]),
  timeline: z
    .array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD."), text: z.string().trim().min(1).max(1000) }))
    .max(200)
    .default([]),
  tags: strList(30, 40),
  nodeId: z.preprocess(blankToUndef, z.uuid().optional()),
});
export type ProfileInput = z.infer<typeof profileBody>;

export const profileQuery = z.object({
  front: z.enum(FRONTS),
  q: z.string().trim().max(100).optional(),
  threat: z.enum(THREAT_LEVELS).optional(),
});

export const reportCreate = z.object({
  front: z.enum(FRONTS),
  reportDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD."),
  classification: z.enum(CLS),
});

export const reportUpdate = z
  .object({
    content: z.string().max(50_000),
    summary: optText(4000).nullable(),
    classification: z.enum(CLS),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada perubahan.");

export const reportTransition = z.object({ to: z.enum(REPORT_STATUSES) });

export const reportQuery = z.object({ front: z.enum(FRONTS) });

/* ───────── Phase 4 ───────── */
import { AUDIT_ACTIONS, ROLES } from "@/lib/domain";

export const auditQuery = z.object({
  action: z.enum(AUDIT_ACTIONS).optional(),
  resourceType: z.string().trim().max(60).regex(/^[a-z_]+$/).optional(),
  q: z.string().trim().max(100).optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  before: z.iso.datetime({ offset: true }).optional(),
});

export const userUpdate = z
  .object({
    fullName: z.string().trim().min(1).max(120),
    role: z.enum(ROLES),
    clearance: z.enum(CLS),
    frontAccess: z.array(z.enum(FRONTS)).max(3),
    unit: optText(120).nullable(),
    isActive: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada perubahan.");

export const attachmentMeta = z.object({
  resourceType: z.enum(["daily_reports", "entity_profiles", "intel_entries"]),
  resourceId: z.uuid(),
  front: z.enum(FRONTS),
  classification: z.enum(CLS),
});

/** Allowlist tipe file; nama file di storage selalu UUID (nama asli hanya metadata) → tidak ada path traversal. */
export const ALLOWED_MIME = ["application/pdf", "image/png", "image/jpeg", "text/plain", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"] as const;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

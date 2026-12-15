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

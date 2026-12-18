import { DOCUMENT_MIME, PHOTO_MIME, VIDEO_MIME } from "./media";
import { z } from "zod";
import { CLASSIFICATIONS, FRONTS, SOURCES } from "@/lib/domain";
import { INCIDENT_METHODS, LAPHAR_SUBSTANCES, TEAM_CLUSTERS } from "@/lib/domain";
import { CLASSIFICATIONS as CLS, THREAT_LEVELS, REPORT_STATUSES } from "@/lib/domain";
import { AUDIT_ACTIONS } from "@/lib/domain";
import { PHOTO_DATA_URL_RE, PHOTO_MAX_CHARS } from "@/lib/photo";
import { passwordPolicy } from "@/lib/auth/password-policy";
import { ROLE_ID_RE } from "@/lib/access";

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
  // Rev 1.3: setiap waypoint milik satu orang (node person) — Mapping Pergerakan per orang.
  entityId: z.preprocess(blankToUndef, z.uuid({ error: "Pilih orang yang dilacak." })),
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

const strList = (maxItems: number, maxLen: number) =>
  z.array(z.string().trim().min(1).max(maxLen)).max(maxItems).default([]);

/** Foto profil: data URL JPEG/PNG/WebP hasil lib/photo.ts; null = hapus foto. */
export const photoDataUrl = z
  .string()
  .max(PHOTO_MAX_CHARS, "Ukuran foto terlalu besar.")
  .regex(PHOTO_DATA_URL_RE, "Format foto tidak valid (JPG, PNG, atau WebP).")
  .nullable();

export const profileBody = z.object({
  front: z.enum(FRONTS),
  classification: z.enum(CLS),
  fullName: z.string().trim().min(1, "Nama wajib diisi.").max(160),
  aliases: strList(20, 80),
  bio: optText(8000),
  threatLevel: z.enum(THREAT_LEVELS).default("low"),
  affiliations: z.array(z.object({ name: z.string().trim().min(1).max(160), role: optText(120) })).max(50).default([]),
  timeline: z
    .array(
      z
        .object({
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD."),
          text: z.string().trim().min(1).max(1000),
          at: z.iso.datetime().optional(),
          latitude: z.number().min(-90).max(90).optional(),
          longitude: z.number().min(-180).max(180).optional(),
        })
        .refine((t) => (t.latitude === undefined) === (t.longitude === undefined), { message: "Latitude dan longitude harus diisi berpasangan." }),
    )
    .max(200)
    .default([]),
  tags: strList(30, 40),
  nodeId: z.preprocess(blankToUndef, z.uuid().optional()),
  photoUrl: photoDataUrl.optional(),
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

export const auditQuery = z.object({
  action: z.enum(AUDIT_ACTIONS).optional(),
  resourceType: z.string().trim().max(60).regex(/^[a-z_]+$/).optional(),
  q: z.string().trim().max(100).optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  before: z.iso.datetime({ offset: true }).optional(),
});

/** Id peran: slug terbaca (app_roles.id), mis. analyst atau analis_junior. */
export const roleId = z.string("Pilih peran.").regex(ROLE_ID_RE, "Peran tidak valid.");

/** Tambah user manual oleh admin. Akun langsung aktif kecuali dimatikan. */
export const userCreate = z.object({
  email: z.email("Email tidak valid.").max(254).toLowerCase(),
  password: passwordPolicy.max(256),
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120),
  role: roleId,
  clearance: z.enum(CLS),
  frontAccess: z.array(z.enum(FRONTS)).max(3).default([]),
  unit: optText(120).nullable().default(null),
  isActive: z.boolean().default(true),
  teamCluster: z.enum(TEAM_CLUSTERS).nullable().default(null),
});

export const userUpdate = z
  .object({
    fullName: z.string().trim().min(1).max(120),
    /** Id peran (diperiksa di server). */
    role: roleId,
    clearance: z.enum(CLS),
    frontAccess: z.array(z.enum(FRONTS)).max(3),
    unit: optText(120).nullable(),
    isActive: z.boolean(),
    teamCluster: z.enum(TEAM_CLUSTERS).nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada perubahan.");

const roleLabel = z.string().trim().min(1, "Nama peran wajib diisi.").max(40, "Nama peran maksimal 40 karakter.");
const roleDescription = z.string().trim().max(160, "Deskripsi maksimal 160 karakter.");
const rolePermissions = z.array(z.string().max(40)).max(100);



export const roleCreate = z.object({
  label: roleLabel,
  description: roleDescription.default(""),
  permissions: rolePermissions.default([]),
  allFronts: z.boolean().default(false),
  crossTeam: z.boolean().default(false),
  manageAll: z.boolean().default(false),
});

export const roleUpdate = z
  .object({ label: roleLabel, description: roleDescription, permissions: rolePermissions, allFronts: z.boolean(), crossTeam: z.boolean(), manageAll: z.boolean() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada perubahan.");

export const attachmentMeta = z.object({
  resourceType: z.enum(["daily_reports", "entity_profiles", "intel_entries"]),
  resourceId: z.uuid(),
  front: z.enum(FRONTS),
  classification: z.enum(CLS),
});

/** Allowlist tipe file; nama file di storage selalu UUID (nama asli hanya metadata) → tidak ada path traversal. */
export const ALLOWED_MIME = [...DOCUMENT_MIME, ...PHOTO_MIME, ...VIDEO_MIME] as const;

/* ───────── Revisi 1.2–1.3 ───────── */

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD.");
const csvOf = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess((v) => (typeof v === "string" && v !== "" ? v.split(",") : undefined), z.array(z.enum(values)).min(1).optional());

export const periodQuery = z
  .object({ from: ymd.optional(), to: ymd.optional(), days: z.coerce.number().int().min(1).max(366).optional() })
  .refine((v) => !v.from || !v.to || v.from <= v.to, "Tanggal awal harus sebelum tanggal akhir.");

export const lapharQuery = z.object({ front: z.enum(FRONTS) });

export const lapharCreate = tagSchema
  .extend({
    reportDate: ymd,
    officerCode: z.string().trim().min(1, "Petugas wajib diisi.").max(40),
    informant: optText(200),
    keyFigure: optText(200),
    substancePrimary: z.enum(LAPHAR_SUBSTANCES),
    substances: z.array(z.enum(LAPHAR_SUBSTANCES)).min(1, "Pilih minimal satu klaster substansi.").max(LAPHAR_SUBSTANCES.length),
    substanceNote: optText(500),
    summary: z.string().trim().min(1, "Inti laporan wajib diisi.").max(4000),
    remarks: optText(1000),
    locationName: optText(160),
    submit: z.boolean().default(false),
  })
  .refine((v) => v.classification !== "biasa", { message: "Klasifikasi butir laporan harian minimal Terbatas.", path: ["classification"] })
  .refine((v) => v.substances.includes(v.substancePrimary), { message: "Substansi utama harus termasuk dalam pilihan substansi.", path: ["substancePrimary"] })
  .refine((v) => !v.substances.includes("lainnya") || !!v.substanceNote, { message: "Substansi \"Lainnya\" wajib disertai keterangan.", path: ["substanceNote"] });
export type LapharCreateInput = z.infer<typeof lapharCreate>;

export const lapharForward = z.object({ forwardedTo: z.string().trim().min(1, "Tujuan penerusan wajib diisi.").max(160) });

export const lapharImport = z.object({ front: z.enum(FRONTS), rows: z.array(z.record(z.string(), z.unknown())).min(1).max(2000) });

export const incidentQuery = z.object({ front: z.enum(FRONTS) });

const victims = z.coerce.number().int().min(0, "Jumlah korban tidak boleh negatif.").max(10_000);
export const incidentCreate = tagSchema
  .extend({
    occurredAt: z.iso.datetime({ offset: true }),
    locationName: z.string().trim().min(1, "Nama lokasi wajib diisi.").max(160),
    district: optText(120),
    regency: z.string().trim().min(1, "Kabupaten wajib diisi.").max(120),
    province: z.string().trim().min(1, "Provinsi wajib diisi.").max(120),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    perpetrator: z.string().trim().min(1, "Pelaku wajib diisi.").max(200),
    method: z.enum(INCIDENT_METHODS),
    methodNote: optText(300),
    victimsMigrant: victims,
    victimsOap: victims,
    victimsSecurity: victims,
    chronology: optText(4000),
    lapharItemId: z.preprocess(blankToUndef, z.uuid().optional()),
  })
  .refine((v) => v.method !== "lainnya" || !!v.methodNote, { message: "Metode \"Lainnya\" wajib disertai keterangan.", path: ["methodNote"] });
export type IncidentCreateInput = z.infer<typeof incidentCreate>;

export const kpiQuery = z.object({ fronts: csvOf(FRONTS), clusters: csvOf(TEAM_CLUSTERS) });

export const bangsitSave = z.object({
  title: z.string().trim().min(1, "Judul wajib diisi.").max(200),
  from: ymd,
  to: ymd,
  fronts: z.array(z.enum(FRONTS)).min(1),
  clusters: z.array(z.enum(TEAM_CLUSTERS)).min(1),
  narrative: z.object({
    alarm: z.string().trim().min(1, "Alarm Intelijen wajib diisi sebelum review.").max(2000),
    kesimpulan: z.string().trim().min(1, "Kesimpulan wajib diisi.").max(2000),
    insight: z.array(z.string().trim().min(1).max(600)).min(1, "Isi minimal satu insight.").max(8),
  }),
  submit: z.boolean().default(false),
});

export const personQuick = tagSchema.extend({
  fullName: z.string().trim().min(2, "Nama wajib diisi.").max(160),
  aliases: strList(20, 80),
  threatLevel: z.enum(THREAT_LEVELS).default("medium"),
  photoUrl: photoDataUrl.optional(),
});
export type PersonQuickInput = z.infer<typeof personQuick>;

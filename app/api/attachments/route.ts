import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { dailyReports, entityProfiles, fileAttachments, intelEntries } from "@/drizzle/schema";
import { badRequest } from "@/lib/auth/api";
import { json, secured } from "@/lib/api";
import { encryptFile } from "@/lib/crypto/files";
import { withRls } from "@/lib/db";
import { isVideo, MAX_DOCUMENT_BYTES, MAX_PROFILE_BYTES, MAX_VIDEO_BYTES } from "@/lib/media";
import type { AttachmentDto } from "@/lib/domain";
import { isUiPreview } from "@/lib/preview";
import { createAdminClient } from "@/lib/supabase/admin";
import { ALLOWED_MIME, attachmentMeta } from "@/lib/validation";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { attachmentModule } from "@/lib/access";

const listQuery = z.object({ resourceType: z.enum(["daily_reports", "entity_profiles", "intel_entries"]), resourceId: z.uuid() });

export function GET(request: NextRequest) {
  return secured({}, async (user) => {
    const q = listQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!q.success) return badRequest("Parameter tidak valid.");
    const mod = attachmentModule(q.data.resourceType);
    const denied = mod && (await requirePermission(user.id, `${mod}.view`));
    if (denied) return denied;
    if (isUiPreview()) return json([] satisfies AttachmentDto[]);
    const rows = await withRls(user.id, (tx) =>
      tx
        .select()
        .from(fileAttachments)
        .where(and(eq(fileAttachments.resourceType, q.data.resourceType), eq(fileAttachments.resourceId, q.data.resourceId)))
        .orderBy(desc(fileAttachments.createdAt)),
    );
    return json(rows.map((r): AttachmentDto => ({ id: r.id, fileName: r.fileName, fileSize: r.fileSize, mimeType: r.mimeType, classification: r.classification, createdAt: r.createdAt.toISOString() })));
  });
}

/** Verifikasi tipe nyata via magic bytes — Content-Type dari klien tidak dipercaya. */
function sniff(buf: Buffer, name: string): (typeof ALLOWED_MIME)[number] | null {
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return /\.xlsx$/i.test(name) ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  if (buf.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return "video/webm";
  if (buf.subarray(4, 8).toString("latin1") === "ftyp") {
    const brand = buf.subarray(8, 12).toString("latin1");
    if (brand === "qt  ") return "video/quicktime";
    // Merek lain (mis. HEIC/AVIF) sengaja ditolak.
    return /^(isom|iso[2-9]|mp4[12]|avc1|M4V |3gp)/.test(brand) ? "video/mp4" : null;
  }
  if (!buf.subarray(0, 4096).includes(0)) return "text/plain";
  return null;
}

export function POST(request: NextRequest) {
  return secured({ write: true }, async (user) => {
    const len = Number(request.headers.get("content-length") ?? 0);
    if (len > MAX_PROFILE_BYTES + 64 * 1024) return json({ error: "Ukuran file melebihi 100 MB." }, 413);

    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!form || !(file instanceof File)) return badRequest("File wajib diunggah.");
    if (file.size === 0 || file.size > MAX_PROFILE_BYTES) return badRequest("Ukuran file harus 1 B – 100 MB.");
    const meta = attachmentMeta.safeParse({
      resourceType: form.get("resourceType"),
      resourceId: form.get("resourceId"),
      front: form.get("front"),
      classification: form.get("classification"),
    });
    if (!meta.success) return badRequest(meta.error.issues[0]?.message ?? "Metadata tidak valid.");
    const m = meta.data;
    const mod = attachmentModule(m.resourceType);
    // Lampiran = bagian dari data induknya: cukup izin "Tambah" atau "Ubah" pada modul induk.
    const denied = mod && (await requirePermission(user.id, `${mod}.create`, `${mod}.edit`));
    if (denied) return denied;

    const plain = Buffer.from(await file.arrayBuffer());
    const mime = sniff(plain, file.name);
    if (!mime) return badRequest("Tipe file tidak diizinkan (PDF, DOCX, XLSX, teks, foto JPG/PNG/WebP, atau video MP4/WebM/MOV).");
    const max = m.resourceType === "entity_profiles" ? MAX_PROFILE_BYTES : isVideo(mime) ? MAX_VIDEO_BYTES : MAX_DOCUMENT_BYTES;
    if (plain.length > max) return badRequest(`Ukuran file melebihi ${max / 1024 / 1024} MB.`);

    const safeName = file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 120) || "file";
    const enc = encryptFile(plain);
    const path = `${m.front}/${randomUUID()}`;
    const admin = createAdminClient();

    const up = await admin.storage.from("attachments").upload(path, enc.ciphertext, { contentType: "application/octet-stream", upsert: false });
    if (up.error) {
      console.error("[attach] upload gagal", up.error.message);
      return json({ error: "Gagal menyimpan file." }, 500);
    }

    try {
      const id = await withRls(user.id, async (tx) => {
        // Resource induk harus terlihat oleh user (RLS) → tidak bisa melampirkan ke objek yang tidak boleh dilihat.
        const parent =
          m.resourceType === "daily_reports"
            ? await tx.select({ id: dailyReports.id }).from(dailyReports).where(eq(dailyReports.id, m.resourceId))
            : m.resourceType === "entity_profiles"
              ? await tx.select({ id: entityProfiles.id }).from(entityProfiles).where(eq(entityProfiles.id, m.resourceId))
              : await tx.select({ id: intelEntries.id }).from(intelEntries).where(eq(intelEntries.id, m.resourceId));
        if (parent.length === 0) return null;
        const [row] = await tx
          .insert(fileAttachments)
          .values({
            resourceType: m.resourceType,
            resourceId: m.resourceId,
            fileName: safeName,
            filePath: path,
            fileSize: plain.length,
            mimeType: mime,
            classification: m.classification,
            front: m.front,
            encIv: enc.iv,
            encTag: enc.tag,
            encKeyWrapped: enc.wrappedKey,
            uploadedBy: user.id,
          })
          .returning({ id: fileAttachments.id });
        return row.id;
      });
      if (!id) {
        await admin.storage.from("attachments").remove([path]);
        return json({ error: "Data induk tidak ditemukan atau akses ditolak." }, 404);
      }
      return json({ id }, 201);
    } catch (err) {
      await admin.storage.from("attachments").remove([path]); // jangan tinggalkan objek yatim
      throw err;
    }
  });
}

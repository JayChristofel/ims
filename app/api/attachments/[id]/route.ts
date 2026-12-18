import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fileAttachments } from "@/drizzle/schema";
import { badRequest, notFoundJson } from "@/lib/auth/api";
import { json, secured } from "@/lib/api";
import { logAudit } from "@/lib/auth/audit";
import { decryptFile } from "@/lib/crypto/files";
import { withRls } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase/admin";
import { attachmentModule } from "@/lib/access";
import { requirePermission } from "@/lib/auth/permissions";

export function GET(_r: NextRequest, ctx: RouteContext<"/api/attachments/[id]">) {
  return secured({}, async (user) => {
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
    // SELECT lewat RLS (front + clearance) = otorisasi unduhan. Service role baru dipakai setelah lolos.
    const [row] = await withRls(user.id, (tx) => tx.select().from(fileAttachments).where(eq(fileAttachments.id, id)));
    if (!row || !row.encIv || !row.encTag || !row.encKeyWrapped) return notFoundJson();
    const mod = attachmentModule(row.resourceType);
    const denied = mod && (await requirePermission(user.id, `${mod}.view`));
    if (denied) return denied;

    const dl = await createAdminClient().storage.from("attachments").download(row.filePath);
    if (dl.error || !dl.data) return json({ error: "File tidak tersedia." }, 404);

    let plain: Buffer;
    try {
      plain = decryptFile(Buffer.from(await dl.data.arrayBuffer()), { iv: row.encIv, tag: row.encTag, wrappedKey: row.encKeyWrapped });
    } catch {
      return json({ error: "File rusak atau kunci tidak cocok." }, 500);
    }
    await logAudit({ userId: user.id, action: "READ", resourceType: "file_attachments", resourceId: id });

    return new Response(new Uint8Array(plain), {
      headers: {
        "Content-Type": row.mimeType ?? "application/octet-stream",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(row.fileName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
      },
    });
  });
}

export function DELETE(_r: NextRequest, ctx: RouteContext<"/api/attachments/[id]">) {
  return secured({ write: true }, async (user) => {
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
    const [cur] = await withRls(user.id, (tx) => tx.select({ resourceType: fileAttachments.resourceType }).from(fileAttachments).where(eq(fileAttachments.id, id)));
    if (!cur) return notFoundJson();
    const mod = attachmentModule(cur.resourceType);
    const denied = mod && (await requirePermission(user.id, `${mod}.edit`, `${mod}.delete`));
    if (denied) return denied;
    const rows = await withRls(user.id, (tx) => tx.delete(fileAttachments).where(eq(fileAttachments.id, id)).returning({ path: fileAttachments.filePath }));
    if (!rows.length) return notFoundJson();
    await createAdminClient().storage.from("attachments").remove([rows[0].path]);
    return json({ id });
  });
}

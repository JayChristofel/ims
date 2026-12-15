import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { userProfiles } from "@/drizzle/schema";
import { badRequest, notFoundJson } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { isSuperAdmin } from "@/lib/admin";
import { logAudit } from "@/lib/auth/audit";
import { withRls } from "@/lib/db";
import { userUpdate } from "@/lib/validation";

export function PATCH(request: NextRequest, ctx: RouteContext<"/api/admin/users/[id]">) {
  return secured({ write: true }, async (user) => {
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
    const parsed = userUpdate.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const { teamCluster, ...v } = parsed.data;
    // Kolom user_profiles.team_cluster belum ada sampai migrasi rev 1.2; jangan diam-diam mengabaikan perubahan klaster.
    if (teamCluster !== undefined) return json({ error: "Klaster tim belum didukung database (menunggu migrasi revisi 1.2)." }, 501);
    if (Object.keys(v).length === 0) return badRequest("Tidak ada perubahan.");
    // Cegah admin mengunci/menurunkan dirinya sendiri (sisa admin bisa nol).
    if (id === user.id && (v.role !== undefined && v.role !== "super_admin" || v.isActive === false)) {
      return badRequest("Tidak dapat menurunkan peran atau menonaktifkan akun Anda sendiri.");
    }
    const res = await withRls(user.id, async (tx) => {
      if (!(await isSuperAdmin(tx, user.id))) return "forbidden" as const;
      const rows = await tx.update(userProfiles).set(v).where(eq(userProfiles.id, id)).returning({ id: userProfiles.id });
      return rows.length ? ("ok" as const) : null;
    });
    if (res === "forbidden") return json({ error: "Akses ditolak." }, 403);
    if (!res) return notFoundJson();
    await logAudit({ userId: user.id, action: "UPDATE", resourceType: "user_profiles", resourceId: id, meta: { fields: Object.keys(v) } });
    return json({ id });
  });
}

import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { userProfiles } from "@/drizzle/schema";
import { badRequest, notFoundJson } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { activeAccessManagers, canManageUser, frontsWithin, loadActor, loadRole } from "@/lib/admin";
import { isAccessManager, withinAccess } from "@/lib/access";
import { logAudit } from "@/lib/auth/audit";
import { withRls } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase/admin";
import { userUpdate } from "@/lib/validation";

const LAST_ADMIN = "Harus tetap ada minimal satu pengguna aktif yang dapat mengelola pengguna dan peran.";
const ABOVE = "Anda tidak dapat mengubah pengguna yang aksesnya (peran/clearance) melebihi akses Anda.";

export function PATCH(request: NextRequest, ctx: RouteContext<"/api/admin/users/[id]">) {
  return secured({ write: true, perm: "users.edit" }, async (user) => {
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
    const parsed = userUpdate.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const { role, ...rest } = parsed.data;
    const self = id === user.id;
    if (self && rest.isActive === false) return badRequest("Tidak dapat menonaktifkan akun Anda sendiri.");
    const res = await withRls(user.id, async (tx) => {
      const actor = await loadActor(tx, user.id);
      if (!actor) return "forbidden" as const;
      const [cur] = await tx.select().from(userProfiles).where(eq(userProfiles.id, id));
      if (!cur) return null;
      const curRole = cur.role ? await loadRole(tx, cur.role) : null;
      if (!self && !canManageUser(actor, curRole, cur.clearance)) return "above" as const;
      let nextRole = curRole;
      if (role !== undefined && role !== (cur.role ?? "")) {
        if (self) return "self" as const;
        nextRole = await loadRole(tx, role);
        if (!nextRole) return "bad_role" as const;
        if (!withinAccess(actor, nextRole)) return "escalate" as const;
      }
      if (rest.clearance && !canManageUser(actor, null, rest.clearance)) return "escalate" as const;
      if (rest.frontAccess && !self && !frontsWithin(actor, rest.frontAccess)) return "escalate" as const;
      const wasManager = cur.isActive && !!curRole && isAccessManager(curRole);
      const staysManager = (rest.isActive ?? cur.isActive) && !!nextRole && isAccessManager(nextRole);
      if (wasManager && !staysManager && (await activeAccessManagers(tx, id)) < 1) return "last_admin" as const;
      const set = { ...rest, ...(nextRole !== curRole && { role: nextRole!.id }) };
      if (!Object.keys(set).length) return "ok" as const;
      const rows = await tx.update(userProfiles).set(set).where(eq(userProfiles.id, id)).returning({ id: userProfiles.id });
      return rows.length ? ("ok" as const) : null;
    });
    if (res === "forbidden") return json({ error: "Akses ditolak." }, 403);
    if (res === "above") return json({ error: ABOVE }, 403);
    if (res === "escalate") return json({ error: "Peran, clearance, atau front yang diberikan tidak boleh melebihi milik Anda." }, 403);
    if (res === "self") return badRequest("Tidak dapat mengubah peran Anda sendiri.");
    if (res === "bad_role") return badRequest("Peran tidak ditemukan.");
    if (res === "last_admin") return badRequest(LAST_ADMIN);
    if (!res) return notFoundJson();
    await logAudit({ userId: user.id, action: "UPDATE", resourceType: "user_profiles", resourceId: id, meta: { fields: Object.keys(parsed.data), ...(role !== undefined && { role }) } });
    return json({ id });
  });
}

/**
 * Hapus akun permanen (termasuk menolak pendaftar). Akun yang pernah membuat/menandatangani data tidak bisa dihapus
 * (data menyimpan pembuatnya) dan cukup dinonaktifkan; akun sendiri dan pengelola akses aktif terakhir juga tidak.
 */
export function DELETE(_request: NextRequest, ctx: RouteContext<"/api/admin/users/[id]">) {
  return secured({ write: true, perm: "users.delete" }, async (user) => {
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
    if (id === user.id) return badRequest("Tidak dapat menghapus akun Anda sendiri.");
    const res = await withRls(user.id, async (tx) => {
      const actor = await loadActor(tx, user.id);
      if (!actor) return "forbidden" as const;
      const [row] = await tx.select().from(userProfiles).where(eq(userProfiles.id, id));
      if (!row) return null;
      const role = row.role ? await loadRole(tx, row.role) : null;
      if (!canManageUser(actor, role, row.clearance)) return "above" as const;
      if (row.isActive && role && isAccessManager(role) && (await activeAccessManagers(tx, id)) < 1) return "last_admin" as const;
      return row;
    });
    if (res === "forbidden") return json({ error: "Akses ditolak." }, 403);
    if (res === "above") return json({ error: ABOVE }, 403);
    if (res === "last_admin") return badRequest(LAST_ADMIN);
    if (!res) return notFoundJson();

    const admin = createAdminClient();
    const { data: hasRecords, error: e1 } = await admin.rpc("user_has_records", { uid: id });
    if (e1) {
      console.error("[admin] cek data user gagal", e1.message);
      return json({ error: "Gagal memeriksa data pengguna." }, 500);
    }
    if (hasRecords) return json({ error: `${res.fullName} sudah pernah membuat data, jadi tidak dapat dihapus permanen. Nonaktifkan akunnya saja.` }, 409);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) {
      console.error("[admin] gagal menghapus user", error.message);
      return json({ error: "Pengguna gagal dihapus." }, 500);
    }
    const rejected = !res.isActive && !res.approvedAt;
    await logAudit({ userId: user.id, action: "DELETE", resourceType: "user_profiles", resourceId: id, meta: { fullName: res.fullName, ...(rejected && { rejected: true }) } });
    return json({ id, rejected });
  });
}

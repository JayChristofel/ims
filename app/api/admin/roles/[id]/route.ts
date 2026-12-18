import { and, count, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { appRoles, userProfiles } from "@/drizzle/schema";
import { badRequest, notFoundJson } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { activeAccessManagers } from "@/lib/admin";
import { isAccessManager, normalizePermissions, withinAccess } from "@/lib/access";
import { logAudit } from "@/lib/auth/audit";
import { withRls } from "@/lib/db";
import { labelTaken, loadAccess, loadRole, setRolePermissions } from "@/lib/roles";
import { roleId, roleUpdate } from "@/lib/validation";

/** Ubah nama, deskripsi, izin, atau cakupan peran. */
export function PATCH(request: NextRequest, ctx: RouteContext<"/api/admin/roles/[id]">) {
  return secured({ write: true, perm: "users.edit" }, async (user) => {
    const { id } = await ctx.params;
    if (!roleId.safeParse(id).success) return badRequest("ID tidak valid.");
    const parsed = roleUpdate.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const v = parsed.data;

    const res = await withRls(user.id, async (tx) => {
      const me = await loadAccess(tx, user.id);
      const cur = await loadRole(tx, id);
      if (!me) return "forbidden" as const;
      if (!cur) return null;
      if (!withinAccess(me, cur)) return "above" as const;
      const next = {
        permissions: v.permissions === undefined ? cur.permissions : normalizePermissions(v.permissions),
        allFronts: v.allFronts ?? cur.allFronts,
        crossTeam: v.crossTeam ?? cur.crossTeam,
        manageAll: v.manageAll ?? cur.manageAll,
      };
      if (!withinAccess(me, next)) return "escalate" as const;
      if (v.label !== undefined && (await labelTaken(tx, v.label, id))) return "taken" as const;
      // Jangan sampai tidak ada lagi yang bisa mengelola akses.
      if (isAccessManager(cur) && !isAccessManager(next)) {
        if (me.roleId === id) return "self_lock" as const;
        const [{ n }] = await tx.select({ n: count() }).from(userProfiles).where(and(eq(userProfiles.role, id), eq(userProfiles.isActive, true)));
        if (n > 0 && (await activeAccessManagers(tx)) - n < 1) return "last_admin" as const;
      }
      await tx
        .update(appRoles)
        .set({ ...(v.label !== undefined && { label: v.label }), ...(v.description !== undefined && { description: v.description }), allFronts: next.allFronts, crossTeam: next.crossTeam, manageAll: next.manageAll, updatedAt: new Date() })
        .where(eq(appRoles.id, id));
      const permissions = v.permissions === undefined ? undefined : await setRolePermissions(tx, id, next.permissions);
      return { label: v.label ?? cur.label, permissions };
    });
    if (res === "forbidden") return json({ error: "Akses ditolak." }, 403);
    if (res === null) return notFoundJson();
    if (res === "above") return json({ error: "Anda tidak dapat mengubah peran yang aksesnya melebihi akses Anda." }, 403);
    if (res === "escalate") return json({ error: "Peran tidak boleh memiliki izin atau cakupan yang tidak Anda miliki." }, 403);
    if (res === "self_lock") return badRequest("Anda tidak dapat melepas izin Lihat/Ubah Manajemen User dari peran yang sedang Anda pakai.");
    if (res === "last_admin") return badRequest("Harus tetap ada minimal satu pengguna aktif yang dapat mengelola pengguna dan peran.");
    if (res === "taken") return json({ error: "Nama peran sudah dipakai." }, 409);
    await logAudit({ userId: user.id, action: "UPDATE", resourceType: "app_roles", meta: { id, label: res.label, fields: Object.keys(v), ...(res.permissions && { permissions: res.permissions }) } });
    return json({ id });
  });
}

/** Hapus peran (harus tanpa anggota). */
export function DELETE(_request: NextRequest, ctx: RouteContext<"/api/admin/roles/[id]">) {
  return secured({ write: true, perm: "users.delete" }, async (user) => {
    const { id } = await ctx.params;
    if (!roleId.safeParse(id).success) return badRequest("ID tidak valid.");
    const res = await withRls(user.id, async (tx) => {
      const me = await loadAccess(tx, user.id);
      const cur = await loadRole(tx, id);
      if (!me) return "forbidden" as const;
      if (!cur) return null;
      if (!withinAccess(me, cur)) return "above" as const;
      const [{ n }] = await tx.select({ n: count() }).from(userProfiles).where(eq(userProfiles.role, id));
      if (n > 0) return { inUse: n };
      await tx.delete(appRoles).where(eq(appRoles.id, id));
      return { label: cur.label };
    });
    if (res === "forbidden") return json({ error: "Akses ditolak." }, 403);
    if (res === null) return notFoundJson();
    if (res === "above") return json({ error: "Anda tidak dapat menghapus peran yang aksesnya melebihi akses Anda." }, 403);
    if ("inUse" in res) return json({ error: `Peran masih dipakai ${res.inUse} pengguna. Pindahkan penggunanya ke peran lain dulu.` }, 409);
    await logAudit({ userId: user.id, action: "DELETE", resourceType: "app_roles", meta: { id, label: res.label } });
    return json({ id });
  });
}

import { asc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { userProfiles } from "@/drizzle/schema";
import { badRequest } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { logAudit } from "@/lib/auth/audit";
import { userCreate } from "@/lib/validation";
import { canManageUser, frontsWithin, loadActor, loadRole } from "@/lib/admin";
import { withRls } from "@/lib/db";
import type { AdminUserDto } from "@/lib/domain";
import { isUiPreview, previewUsers } from "@/lib/preview";
import { createAdminClient } from "@/lib/supabase/admin";

export function GET() {
  return secured({ perm: "users.view" }, async (user) => {
    if (isUiPreview()) return json(previewUsers());
    const rows = await withRls(user.id, (tx) => tx.select().from(userProfiles).orderBy(asc(userProfiles.fullName)));
    const { data } = await createAdminClient().auth.admin.listUsers({ page: 1, perPage: 1000 });
    const email = new Map((data?.users ?? []).map((u) => [u.id, u.email ?? null]));
    const out: AdminUserDto[] = rows.map((r) => ({
      id: r.id,
      email: email.get(r.id) ?? null,
      fullName: r.fullName,
      role: r.role ?? "",
      clearance: r.clearance,
      frontAccess: r.frontAccess,
      unit: r.unit,
      isActive: r.isActive,
      pending: !r.isActive && r.approvedAt === null,
      teamCluster: r.teamCluster,
    }));
    return json(out);
  });
}

/** Tambah user manual. Akun Auth dibuat dulu (service role), lalu profil diisi sebagai pelaku (RLS + anti-eskalasi); gagal = akun dibatalkan. */
export function POST(request: NextRequest) {
  return secured({ write: true, perm: "users.create" }, async (user) => {
    const parsed = userCreate.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const { email, password, role, ...profile } = parsed.data;
    const pre = await withRls(user.id, async (tx) => {
      const actor = await loadActor(tx, user.id);
      if (!actor) return "forbidden" as const;
      const target = await loadRole(tx, role);
      if (!target) return "bad_role" as const;
      if (!canManageUser(actor, target, profile.clearance) || !frontsWithin(actor, profile.frontAccess)) return "escalate" as const;
      return "ok" as const;
    });
    if (pre === "forbidden") return json({ error: "Akses ditolak." }, 403);
    if (pre === "bad_role") return badRequest("Peran tidak ditemukan.");
    if (pre === "escalate") return json({ error: "Peran, clearance, atau front pengguna baru tidak boleh melebihi milik Anda." }, 403);

    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: profile.fullName } });
    if (error?.code === "email_exists") return json({ error: "Email sudah terdaftar." }, 409);
    if (error || !data.user) {
      console.error("[admin] gagal membuat user", error?.code, error?.message);
      return json({ error: "Pengguna gagal dibuat." }, 500);
    }
    const id = data.user.id;
    try {
      const rows = await withRls(user.id, (tx) => tx.update(userProfiles).set({ ...profile, role: role }).where(eq(userProfiles.id, id)).returning({ id: userProfiles.id }));
      if (!rows.length) throw Object.assign(new Error("profil tidak dapat diisi"), { code: "42501" });
    } catch (err) {
      await admin.auth.admin.deleteUser(id);
      throw err;
    }
    await logAudit({ userId: user.id, action: "CREATE", resourceType: "user_profiles", resourceId: id, meta: { email, role } });
    return json({ id }, 201);
  });
}

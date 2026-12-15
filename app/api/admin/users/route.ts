import { asc } from "drizzle-orm";
import { userProfiles } from "@/drizzle/schema";
import { json, secured } from "@/lib/api";
import { isSuperAdmin } from "@/lib/admin";
import { withRls } from "@/lib/db";
import type { AdminUserDto } from "@/lib/domain";
import { isUiPreview, previewUsers } from "@/lib/preview";
import { createAdminClient } from "@/lib/supabase/admin";

export function GET() {
  return secured({}, async (user) => {
    if (isUiPreview()) return json(previewUsers());
    const rows = await withRls(user.id, async (tx) => ((await isSuperAdmin(tx, user.id)) ? tx.select().from(userProfiles).orderBy(asc(userProfiles.fullName)) : null));
    if (!rows) return json({ error: "Akses ditolak." }, 403);

    const { data } = await createAdminClient().auth.admin.listUsers({ page: 1, perPage: 1000 });
    const email = new Map((data?.users ?? []).map((u) => [u.id, u.email ?? null]));
    const out: AdminUserDto[] = rows.map((r) => ({
      id: r.id,
      email: email.get(r.id) ?? null,
      fullName: r.fullName,
      role: r.role,
      clearance: r.clearance,
      frontAccess: r.frontAccess,
      unit: r.unit,
      isActive: r.isActive,
      teamCluster: null, // menunggu migrasi rev 1.2 (user_profiles.team_cluster)
    }));
    return json(out);
  });
}

import type { NextRequest } from "next/server";
import { appRoles } from "@/drizzle/schema";
import { badRequest } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { DEFAULT_ROLES, SCOPES, withinAccess } from "@/lib/access";
import { logAudit } from "@/lib/auth/audit";
import { withRls } from "@/lib/db";
import { isUiPreview } from "@/lib/preview";
import { labelTaken, listRoles, loadAccess, newRoleId, setRolePermissions } from "@/lib/roles";
import { roleCreate } from "@/lib/validation";

export function GET() {
  return secured({ perm: "users.view" }, async (user) => {
    if (isUiPreview()) return json(DEFAULT_ROLES.map((r) => ({ ...r, members: 0 })));
    return json(await withRls(user.id, (tx) => listRoles(tx)));
  });
}

/** Buat peran. Izin & cakupan tidak boleh melebihi milik pembuatnya (anti-eskalasi, dijaga juga trigger DB). */
export function POST(request: NextRequest) {
  return secured({ write: true, perm: "users.create" }, async (user) => {
    const parsed = roleCreate.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const v = parsed.data;
    const res = await withRls(user.id, async (tx) => {
      const me = await loadAccess(tx, user.id);
      if (!me) return "forbidden" as const;
      if (!withinAccess(me, { permissions: v.permissions.filter((p) => p.includes(".")) as never, allFronts: v.allFronts, crossTeam: v.crossTeam, manageAll: v.manageAll })) return "escalate" as const;
      if (await labelTaken(tx, v.label)) return "taken" as const;
      const [row] = await tx.insert(appRoles).values({ id: await newRoleId(tx, v.label), label: v.label, description: v.description, allFronts: v.allFronts, crossTeam: v.crossTeam, manageAll: v.manageAll }).returning({ id: appRoles.id });
      return { id: row.id, permissions: await setRolePermissions(tx, row.id, v.permissions) };
    });
    if (res === "forbidden") return json({ error: "Akses ditolak." }, 403);
    if (res === "escalate") return json({ error: "Peran tidak boleh memiliki izin atau cakupan yang tidak Anda miliki." }, 403);
    if (res === "taken") return json({ error: "Nama peran sudah dipakai." }, 409);
    const scopes = SCOPES.filter((s) => v[s.id]).map((s) => s.id);
    await logAudit({ userId: user.id, action: "CREATE", resourceType: "app_roles", meta: { id: res.id, label: v.label, permissions: res.permissions, scopes } });
    return json({ id: res.id }, 201);
  });
}

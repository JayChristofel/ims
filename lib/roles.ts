import "server-only";
import { and, eq, notInArray, sql } from "drizzle-orm";
import { appRolePermissions, appRoles, userProfiles } from "@/drizzle/schema";
import { NO_SCOPES, normalizePermissions, roleSlug, sortRoles, type Access, type Permission, type RoleDef } from "@/lib/access";
import type { Tx } from "@/lib/db";

const roleColumns = {
  id: appRoles.id,
  label: appRoles.label,
  description: appRoles.description,
  allFronts: appRoles.allFronts,
  crossTeam: appRoles.crossTeam,
  manageAll: appRoles.manageAll,
  permissions: sql<string[]>`coalesce(array_agg(${appRolePermissions.permissionId}) filter (where ${appRolePermissions.permissionId} is not null), '{}')`,
};

const toDef = (r: { permissions: string[] } & Omit<RoleDef, "permissions">): RoleDef => ({ ...r, permissions: normalizePermissions(r.permissions) });

/** Semua peran beserta izin (tabel relasi app_role_permissions) dan cakupannya. */
export async function loadRoles(tx: Tx): Promise<RoleDef[]> {
  const rows = await tx.select(roleColumns).from(appRoles).leftJoin(appRolePermissions, eq(appRolePermissions.roleId, appRoles.id)).groupBy(appRoles.id);
  return sortRoles(rows.map(toDef));
}

export async function loadRole(tx: Tx, id: string): Promise<RoleDef | null> {
  const [r] = await tx.select(roleColumns).from(appRoles).leftJoin(appRolePermissions, eq(appRolePermissions.roleId, appRoles.id)).where(eq(appRoles.id, id)).groupBy(appRoles.id);
  return r ? toDef(r) : null;
}

/** Akses efektif user. null = tanpa profil atau nonaktif. Akun tanpa peran = tanpa izin. */
export async function loadAccess(tx: Tx, userId: string): Promise<Access | null> {
  const [p] = await tx.select({ role: userProfiles.role, active: userProfiles.isActive }).from(userProfiles).where(eq(userProfiles.id, userId));
  if (!p?.active) return null;
  const role = p.role ? await loadRole(tx, p.role) : null;
  if (!role) return { roleId: "", roleLabel: "Tanpa peran", permissions: [], ...NO_SCOPES };
  return { roleId: role.id, roleLabel: role.label, permissions: role.permissions, allFronts: role.allFronts, crossTeam: role.crossTeam, manageAll: role.manageAll };
}

/** Semua peran beserta jumlah anggotanya. */
export async function listRoles(tx: Tx): Promise<(RoleDef & { members: number })[]> {
  const counts = await tx.select({ id: userProfiles.role, n: sql<number>`count(*)::int` }).from(userProfiles).groupBy(userProfiles.role);
  const n = new Map(counts.map((c) => [c.id, c.n]));
  return (await loadRoles(tx)).map((r) => ({ ...r, members: n.get(r.id) ?? 0 }));
}

/** Ganti seluruh izin satu peran (trigger DB menolak izin yang tidak dimiliki pelaku). */
export async function setRolePermissions(tx: Tx, roleId: string, perms: readonly string[]): Promise<Permission[]> {
  const next = normalizePermissions(perms);
  await tx.delete(appRolePermissions).where(next.length ? and(eq(appRolePermissions.roleId, roleId), notInArray(appRolePermissions.permissionId, next)) : eq(appRolePermissions.roleId, roleId));
  if (next.length) await tx.insert(appRolePermissions).values(next.map((permissionId) => ({ roleId, permissionId }))).onConflictDoNothing();
  return next;
}

/** Nama peran unik tanpa membedakan huruf besar/kecil. */
export async function labelTaken(tx: Tx, label: string, exceptId?: string): Promise<boolean> {
  const [hit] = await tx
    .select({ id: appRoles.id })
    .from(appRoles)
    .where(and(sql`lower(btrim(${appRoles.label})) = ${label.trim().toLowerCase()}`, sql`${appRoles.id} <> ${exceptId ?? ""}`));
  return !!hit;
}

/** ID baru untuk peran: slug dari namanya, diberi akhiran _2, _3, ... bila sudah dipakai. */
export async function newRoleId(tx: Tx, label: string): Promise<string> {
  const base = roleSlug(label);
  const taken = new Set((await tx.select({ id: appRoles.id }).from(appRoles).where(sql`${appRoles.id} like ${base + "%"}`)).map((r) => r.id));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}_${i}`)) return `${base}_${i}`;
}

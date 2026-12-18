import "server-only";
import { and, count, eq, inArray } from "drizzle-orm";
import { appRolePermissions, userProfiles } from "@/drizzle/schema";
import { CLASSIFICATIONS, type Classification } from "@/lib/domain";
import { withinAccess, type Access, type RoleDef } from "@/lib/access";
import type { Tx } from "@/lib/db";
import { loadAccess, loadRole } from "@/lib/roles";

/** Butir laporan harian butuh tim; peran dengan cakupan semua front boleh tanpa tim (dipaksa juga oleh trigger set_team_cluster). */
export async function canReport(tx: Tx, userId: string): Promise<boolean> {
  const [p] = await tx.select({ team: userProfiles.teamCluster }).from(userProfiles).where(eq(userProfiles.id, userId));
  if (!p) return false;
  return p.team !== null || !!(await loadAccess(tx, userId))?.allFronts;
}

/** Jumlah pengguna aktif yang dapat mengelola akses (izin Lihat + Ubah Manajemen User). */
export async function activeAccessManagers(tx: Tx, exceptUserId?: string): Promise<number> {
  const roles = await tx
    .select({ roleId: appRolePermissions.roleId, n: count() })
    .from(appRolePermissions)
    .where(inArray(appRolePermissions.permissionId, ["users.view", "users.edit"]))
    .groupBy(appRolePermissions.roleId);
  const ids = roles.filter((r) => r.n === 2).map((r) => r.roleId);
  if (!ids.length) return 0;
  const rows = await tx.select({ id: userProfiles.id }).from(userProfiles).where(and(inArray(userProfiles.role, ids), eq(userProfiles.isActive, true)));
  return rows.filter((r) => r.id !== exceptUserId).length;
}

export const clearanceRank = (c: Classification) => CLASSIFICATIONS.indexOf(c);

/** Apakah pelaku boleh mengelola pengguna dengan peran & clearance ini (anti-eskalasi; dijaga juga trigger DB). */
export function canManageUser(actor: Access & { clearance: Classification }, role: RoleDef | null, clearance: Classification): boolean {
  return (!role || withinAccess(actor, role)) && clearanceRank(clearance) <= clearanceRank(actor.clearance);
}

export { loadRole };

export type Actor = Access & { clearance: Classification; frontAccess: string[] };

/** Akses pelaku beserta clearance & front-nya (dibaca dari DB, bukan klaim klien). */
export async function loadActor(tx: Tx, userId: string): Promise<Actor | null> {
  const access = await loadAccess(tx, userId);
  if (!access) return null;
  const [p] = await tx.select({ clearance: userProfiles.clearance, frontAccess: userProfiles.frontAccess }).from(userProfiles).where(eq(userProfiles.id, userId));
  return p ? { ...access, clearance: p.clearance, frontAccess: p.frontAccess } : null;
}

/** Front yang diberikan tidak boleh melebihi milik pelaku (kecuali pelaku punya cakupan semua front). */
export const frontsWithin = (actor: Actor, fronts: readonly string[]) => actor.allFronts || fronts.every((f) => actor.frontAccess.includes(f));

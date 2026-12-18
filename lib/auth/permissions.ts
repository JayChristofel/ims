import "server-only";
import { NextResponse } from "next/server";
import { ALL_PERMISSIONS, hasPermission, type Permission } from "@/lib/access";
import { withRls } from "@/lib/db";
import { isUiPreview } from "@/lib/preview";
import { loadAccess } from "@/lib/roles";

/** Izin efektif user dari database. User nonaktif/tanpa profil = tanpa izin. */
export async function permissionsOf(userId: string): Promise<Permission[]> {
  if (isUiPreview()) return ALL_PERMISSIONS;
  return (await withRls(userId, (tx) => loadAccess(tx, userId)))?.permissions ?? [];
}

export const forbidden = () => NextResponse.json({ error: "Peran Anda tidak memiliki izin untuk tindakan ini." }, { status: 403 });

/** null = boleh (punya salah satu izin); selain itu respons 403 yang siap dikembalikan. */
export async function requirePermission(userId: string, ...any: Permission[]): Promise<NextResponse | null> {
  return hasPermission(await permissionsOf(userId), ...any) ? null : forbidden();
}

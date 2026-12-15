import "server-only";
import { eq } from "drizzle-orm";
import { userProfiles } from "@/drizzle/schema";
import type { Tx } from "@/lib/db";

/** Peran diverifikasi di DB (bukan dari klaim klien). */
export async function isSuperAdmin(tx: Tx, userId: string): Promise<boolean> {
  const [p] = await tx.select({ role: userProfiles.role, active: userProfiles.isActive }).from(userProfiles).where(eq(userProfiles.id, userId));
  return !!p && p.role === "super_admin" && p.active;
}

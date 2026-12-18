import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isUiPreview, PREVIEW_USER } from "@/lib/preview";
import { mfaRequired } from "@/lib/auth/mfa";
import type { Classification, CurrentUser, Front, Role, TeamCluster } from "@/lib/domain";
import { withRls } from "@/lib/db";
import { loadAccess } from "@/lib/roles";

interface ProfileRow {
  full_name: string;
  role: Role;
  clearance: Classification;
  front_access: Front[];
  team_cluster: TeamCluster | null;
  is_active: boolean;
}

/**
 * Data Access Layer: satu-satunya jalur membaca identitas + hak akses user.
 * Membaca cookie → wajib dipanggil di dalam <Suspense> (Cache Components).
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  if (isUiPreview()) return PREVIEW_USER;
  // Sesi dibaca per permintaan; supabase-js memanggil Date.now() yang tidak boleh ikut prerender.
  await connection();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  if (mfaRequired()) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") redirect("/login");
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("full_name, clearance, front_access, team_cluster, is_active")
    .eq("id", auth.user.id)
    .single()
    .overrideTypes<ProfileRow, { merge: false }>();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    redirect("/login");
  }

  const access = await withRls(auth.user.id, (tx) => loadAccess(tx, auth.user.id));
  if (!access) {
    await supabase.auth.signOut();
    redirect("/login");
  }

  return {
    id: auth.user.id,
    ...access,
    email: auth.user.email ?? "",
    fullName: profile.full_name,
    clearance: profile.clearance,
    frontAccess: profile.front_access,
    teamCluster: profile.team_cluster,
  };
});

import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isUiPreview, PREVIEW_USER } from "@/lib/preview";
import type { Classification, CurrentUser, Front, Role } from "@/lib/domain";

interface ProfileRow {
  full_name: string;
  role: Role;
  clearance: Classification;
  front_access: Front[];
  is_active: boolean;
}

/**
 * Data Access Layer: satu-satunya jalur membaca identitas + hak akses user.
 * Membaca cookie → wajib dipanggil di dalam <Suspense> (Cache Components).
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  if (isUiPreview()) return PREVIEW_USER;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") redirect("/login");

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("full_name, role, clearance, front_access, is_active")
    .eq("id", auth.user.id)
    .single()
    .overrideTypes<ProfileRow, { merge: false }>();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    redirect("/login");
  }

  return {
    id: auth.user.id,
    email: auth.user.email ?? "",
    fullName: profile.full_name,
    role: profile.role,
    clearance: profile.clearance,
    frontAccess: profile.front_access,
    // Kolom user_profiles.team_cluster belum ada sampai migrasi rev 1.2 diterapkan (dokumen §4.2).
    teamCluster: null,
  };
});

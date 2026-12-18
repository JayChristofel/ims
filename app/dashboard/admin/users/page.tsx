import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { notFound } from "next/navigation";
import { UserAdmin } from "@/components/admin/user-admin";
import { getCurrentUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Manajemen User" };

export default async function Page() {
  const user = await getCurrentUser();
  if (!user.permissions.includes("users.view")) notFound();

  return (
    <>
      <PageHeader icon="manage_accounts" eyebrow="Administrasi · Akses" title="Manajemen User" description="Atur pengguna, peran & izin, clearance, dan akses front." />
      <UserAdmin selfId={user.id} me={{ roleId: user.roleId, roleLabel: user.roleLabel, permissions: user.permissions, allFronts: user.allFronts, crossTeam: user.crossTeam, manageAll: user.manageAll }} />
    </>
  );
}

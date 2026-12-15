import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { notFound } from "next/navigation";
import { UserAdmin } from "@/components/admin/user-admin";
import { getCurrentUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Manajemen User" };

export default async function Page() {
  const user = await getCurrentUser();
  if (user.role !== "super_admin") notFound();

  return (
    <>
      <PageHeader icon="manage_accounts" eyebrow="Administrasi · Akses" title="Manajemen User" description="Atur peran, clearance, dan akses front. Perubahan tercatat di audit log." />
      <UserAdmin selfId={user.id} />
    </>
  );
}

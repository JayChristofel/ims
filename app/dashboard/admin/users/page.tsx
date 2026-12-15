import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UserAdmin } from "@/components/admin/user-admin";
import { getCurrentUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Manajemen User" };

export default async function Page() {
  const user = await getCurrentUser();
  if (user.role !== "super_admin") notFound();

  return (
    <div className="flex flex-col gap-gutter-xs">
      <h1 className="font-headline text-headline-lg text-dark-on-surface">Manajemen User</h1>
      <p className="mb-gutter-md text-body-sm text-dark-on-surface-variant">Atur peran, clearance, dan akses front. Perubahan tercatat di audit log.</p>
      <UserAdmin selfId={user.id} />
    </div>
  );
}

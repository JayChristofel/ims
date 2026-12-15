import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuditViewer } from "@/components/admin/audit-viewer";
import { getCurrentUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Audit Log Viewer" };

export default async function Page() {
  const user = await getCurrentUser();
  if (user.role !== "super_admin") notFound();

  return (
    <div className="flex flex-col gap-gutter-xs">
      <h1 className="font-headline text-headline-lg text-dark-on-surface">Audit Log Viewer</h1>
      <p className="mb-gutter-md text-body-sm text-dark-on-surface-variant">Catatan tak dapat diubah; hanya super_admin yang dapat membaca (RLS).</p>
      <AuditViewer />
    </div>
  );
}

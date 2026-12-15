import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { notFound } from "next/navigation";
import { AuditViewer } from "@/components/admin/audit-viewer";
import { getCurrentUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Audit Log Viewer" };

export default async function Page() {
  const user = await getCurrentUser();
  if (user.role !== "super_admin") notFound();

  return (
    <>
      <PageHeader icon="receipt_long" eyebrow="Administrasi · Keamanan" title="Audit Log Viewer" description="Catatan tak dapat diubah; hanya super_admin yang dapat membaca (RLS)." />
      <AuditViewer />
    </>
  );
}

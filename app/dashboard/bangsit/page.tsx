import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BangsitBoard } from "@/components/bangsit/bangsit-board";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Bangsit" };

/** Bangsit — Bangun Situasi lintas front & klaster (rev 1.2). Operator lapangan tidak menyusun/membaca Bangsit. */
export default async function BangsitPage() {
  const user = await getCurrentUser();
  const has = (a: "view" | "create" | "edit" | "approve") => user.permissions.includes(`bangsit.${a}`);
  if (!has("view")) notFound();
  const canEdit = has("create") || has("edit");
  const canApprove = has("approve");

  return (
    <>
      <PageHeader
        className="print:hidden"
        icon="dashboard_customize"
        eyebrow="Produk Intelijen · Bangun Situasi"
        title="Bangsit"
        description="Paparan situasi berkala yang disusun otomatis dari KPI pelaporan, Aksi Gangguan Keamanan, klaster substansi laporan harian, aktor jaringan, dan pergerakan — dilengkapi narasi analis dan siap dicetak ke PDF."
      />
      <BangsitBoard userName={user.fullName} canEdit={canEdit} canApprove={canApprove} />
    </>
  );
}

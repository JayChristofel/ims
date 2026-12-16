import type { Metadata } from "next";
import { CompareBoard } from "@/components/compare/compare-board";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Perbandingan Sasaran" };

export default function ComparePage() {
  return (
    <>
      <PageHeader icon="compare_arrows" eyebrow="Sasaran Prioritas" title="Perbandingan" description="Bandingkan 2–4 orang atau organisasi berdampingan: ancaman, jaringan, pergerakan, laporan harian, dan gangguan keamanan." />
      <CompareBoard />
    </>
  );
}

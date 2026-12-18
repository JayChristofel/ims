import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FrontBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/ui/page-header";
import { FrontSync } from "@/components/panels/front-sync";
import { MovementMap } from "@/components/panels/movement-map";
import { NetworkGraph } from "@/components/panels/network-graph";
import { Profiling } from "@/components/panels/profiling";
import { Reporting } from "@/components/panels/reporting";
import { SecurityIncidents } from "@/components/panels/security-incidents";
import { PhasePlaceholder } from "@/components/panels/phase-placeholder";
import { FRONTS, PANELS, PANEL_META, isFront, isPanel } from "@/lib/domain";
import { getCurrentUser } from "@/lib/auth/user";
import { Icon } from "@/components/ui/icon";
import { PANEL_MODULE } from "@/lib/access";

const PANEL_EYEBROW: Record<(typeof PANELS)[number], string> = {
  "network-map": "Analisis Relasi",
  movement: "Geospasial",
  profiling: "Dossier Entitas",
  reporting: "Produk Intelijen",
  "security-incidents": "Kerawanan Wilayah",
};
const PANEL_DESC: Record<(typeof PANELS)[number], string> = {
  "network-map": "Power map 3D: ukuran node mencerminkan skor pengaruh (derajat berbobot per tipe relasi), partikel menunjukkan arah aliran komando, dana, dan komunikasi.",
  movement: "Plot waypoint dan rute pergerakan entitas di atas peta MapLibre (taktis gelap, satelit, jalan), lengkap dengan heatmap dan geofence.",
  profiling: "Kartu profil entitas lengkap dengan tingkat ancaman, alias, afiliasi, dan lampiran dokumen terenkripsi.",
  reporting: "Laporan harian per front dengan alur persetujuan Draft → Review → Approved → Distributed, butir laporan harian berklaster substansi, dan KPI pelaporan.",
  "security-incidents": "Daftar aksi gangguan keamanan — tanggal, tempat, pelaku, metode, dan korban (pendatang, OAP, aparat) — dalam peta sebaran dan grafik waktu & korban.",
};

export function generateStaticParams() {
  return PANELS.flatMap((panel) => FRONTS.map((front) => ({ panel, front })));
}

export async function generateMetadata({ params }: PageProps<"/dashboard/[panel]/[front]">): Promise<Metadata> {
  const { panel } = await params;
  return { title: isPanel(panel) ? PANEL_META[panel].short : "Panel" };
}

export default async function PanelPage({ params }: PageProps<"/dashboard/[panel]/[front]">) {
  const { panel, front } = await params;
  if (!isPanel(panel) || !isFront(front)) notFound();

  const user = await getCurrentUser();
  const mod = PANEL_MODULE[panel];
  // Izin & cakupan peran; RLS menegakkan aturan yang sama di database.
  const has = (a: string) => user.permissions.includes(`${mod}.${a}` as (typeof user.permissions)[number]);
  if (!has("view")) notFound();
  const allowed = user.allFronts || user.frontAccess.includes(front);

  const canWrite = has("create") || has("edit") || has("delete");
  const canApprove = has("approve");
  const live = allowed;

  return (
    <>
      <FrontSync front={front} />
      {live ? (
        <>
          <PageHeader
            icon={PANEL_META[panel].icon}
            eyebrow={<>Panel 0{PANELS.indexOf(panel) + 1} · {PANEL_EYEBROW[panel]}</>}
            title={PANEL_META[panel].short}
            badge={<FrontBadge front={front} />}
            description={PANEL_DESC[panel]}
            actions={
              !canWrite && !(panel === "reporting" && canApprove) ? (
                <span className="inline-flex items-center gap-gutter-xs rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[10.5px] tracking-[0.12em] text-dark-on-surface-variant">
                  <Icon name="visibility" className="text-[16px]" />MODE BACA
                </span>
              ) : undefined
            }
          />
          {panel === "network-map" && <NetworkGraph front={front} clearance={user.clearance} canWrite={canWrite} />}
          {panel === "movement" && <MovementMap front={front} clearance={user.clearance} canWrite={canWrite} />}
          {panel === "profiling" && <Profiling front={front} clearance={user.clearance} canWrite={canWrite} />}
          {panel === "reporting" && <Reporting front={front} clearance={user.clearance} canWrite={canWrite} canApprove={canApprove} teamCluster={user.teamCluster} />}
          {panel === "security-incidents" && <SecurityIncidents front={front} clearance={user.clearance} canWrite={canWrite} />}
        </>
      ) : (
        <PhasePlaceholder panel={panel} front={front} allowed={allowed} />
      )}
    </>
  );
}

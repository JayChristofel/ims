import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FrontBadge } from "@/components/shared/badges";
import { FrontSync } from "@/components/panels/front-sync";
import { MovementMap } from "@/components/panels/movement-map";
import { NetworkGraph } from "@/components/panels/network-graph";
import { Profiling } from "@/components/panels/profiling";
import { Reporting } from "@/components/panels/reporting";
import { PhasePlaceholder } from "@/components/panels/phase-placeholder";
import { FRONTS, PANELS, PANEL_META, isFront, isPanel } from "@/lib/domain";
import { getCurrentUser } from "@/lib/auth/user";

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
  const allowed = user.role === "super_admin" || user.role === "commander" || user.frontAccess.includes(front);

  const canWrite = user.role === "super_admin" || user.role === "analyst" || user.role === "field_operator";
  const canApprove = user.role === "super_admin" || user.role === "commander";
  const live = allowed;

  return (
    <>
      <FrontSync front={front} />
      {live ? (
        <>
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg text-dark-on-surface">Panel {PANEL_META[panel].label}</h1>
              <FrontBadge front={front} />
            </div>
            {!canWrite && !(panel === "reporting" && canApprove) && <p className="text-body-sm text-dark-on-surface-variant">Mode baca — peran Anda tidak memiliki akses input.</p>}
          </div>
          {panel === "network-map" && <NetworkGraph front={front} clearance={user.clearance} canWrite={canWrite} />}
          {panel === "movement" && <MovementMap front={front} clearance={user.clearance} canWrite={canWrite} />}
          {panel === "profiling" && <Profiling front={front} clearance={user.clearance} canWrite={canWrite} />}
          {panel === "reporting" && <Reporting front={front} clearance={user.clearance} canWrite={canWrite} canApprove={canApprove} />}
        </>
      ) : (
        <PhasePlaceholder panel={panel} front={front} allowed={allowed} />
      )}
    </>
  );
}

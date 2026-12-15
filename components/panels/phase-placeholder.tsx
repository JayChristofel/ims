import { FrontBadge } from "@/components/shared/badges";
import { PANEL_META, type Front, type Panel } from "@/lib/domain";

const PLAN: Partial<Record<Panel, { phase: string; items: string[] }>> = {
  profiling: {
    phase: "Phase 3 — Minggu 6–7",
    items: ["Kartu profil entitas & mini relationship graph", "Dossier builder & lampiran dokumen", "Risk scoring (Low–Critical)", "Activity timeline & cross-reference"],
  },
  reporting: {
    phase: "Phase 3 — Minggu 6–7",
    items: ["Template laporan harian per front", "Auto-populate highlight 24 jam", "Approval: Draft → Review → Approved → Distributed", "Versioning & ekspor PDF"],
  },
};

export function PhasePlaceholder({ panel, front, allowed }: { panel: Panel; front: Front; allowed: boolean }) {
  const meta = PANEL_META[panel];
  const plan = PLAN[panel] ?? { phase: "—", items: [] };

  if (!allowed) {
    return (
      <div role="alert" className="flex max-w-xl flex-col gap-gutter-sm rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-xl">
        <div className="flex items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-headline-lg text-dark-error" aria-hidden="true">lock</span>
          <h1 className="font-headline text-headline-md text-dark-on-surface">Akses Front Ditolak</h1>
        </div>
        <p className="text-body-sm text-dark-on-surface-variant">
          Akun Anda tidak memiliki Front Access untuk <FrontBadge front={front} className="mx-gutter-xs" />. Hubungi administrator untuk penugasan front.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-gutter-xs">
        <div className="flex items-center gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-dark-on-surface">Panel {meta.label}</h1>
          <FrontBadge front={front} />
        </div>
        <p className="text-body-sm text-dark-on-surface-variant">Rute, kontrol akses front, error boundary, dan loading skeleton sudah aktif.</p>
      </div>

      <section className="flex max-w-2xl flex-col gap-gutter-md rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-lg">
        <header className="flex items-center justify-between border-b border-dark-outline-variant pb-gutter-sm">
          <h2 className="flex items-center gap-gutter-sm font-title text-title-md text-dark-on-surface">
            <span className="material-symbols-outlined text-dark-primary" aria-hidden="true">{meta.icon}</span>
            Belum diimplementasikan
          </h2>
          <span className="font-mono text-mono-sm text-dark-on-surface-variant">{plan.phase}</span>
        </header>
        <ul className="flex flex-col gap-gutter-sm">
          {plan.items.map((i) => (
            <li key={i} className="flex items-center gap-gutter-sm text-body-md text-dark-on-surface-variant">
              <span className="material-symbols-outlined text-title-md text-dark-outline" aria-hidden="true">radio_button_unchecked</span>
              {i}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

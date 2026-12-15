import { FrontBadge } from "@/components/shared/badges";
import { PANEL_META, type Front, type Panel } from "@/lib/domain";
import { Icon } from "@/components/ui/icon";

/** Ditampilkan bila pengguna membuka front di luar Front Access-nya. */
export function PhasePlaceholder({ panel, front }: { panel: Panel; front: Front; allowed?: boolean }) {
  return (
    <div role="alert" className="surface hud animate-fade-up mx-auto mt-section flex max-w-lg flex-col items-center gap-gutter-md p-gutter-xl text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-red-400/25 bg-red-500/10 text-red-300 shadow-[0_0_40px_-8px_rgba(239,68,68,0.6)]" aria-hidden="true">
        <Icon name="lock" className="text-[34px]" />
      </span>
      <span className="eyebrow !text-red-300">Akses Front Ditolak · {PANEL_META[panel].short}</span>
      <h1 className="font-display text-[24px] font-semibold text-dark-on-surface">Anda tidak memiliki izin untuk front ini</h1>
      <p className="text-body-md text-dark-on-surface-variant">
        Akun Anda tidak memiliki Front Access untuk <FrontBadge front={front} className="mx-gutter-xs align-middle" />. Hubungi administrator untuk penugasan front.
      </p>
    </div>
  );
}

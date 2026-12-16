"use client";

import { btnPrimary } from "@/components/forms/fields";
import { Icon } from "@/components/ui/icon";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="surface hud animate-fade-up mx-auto mt-section flex max-w-lg flex-col items-center gap-gutter-md p-gutter-xl text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/25 bg-amber-500/10 text-amber-300 shadow-[0_0_40px_-8px_rgba(245,158,11,0.6)]" aria-hidden="true">
        <Icon name="report" className="text-[32px]" />
      </span>
      <span className="eyebrow !text-amber-300">Gangguan Panel</span>
      <h1 className="font-display text-[24px] font-semibold text-dark-on-surface">Terjadi kesalahan pada panel ini</h1>
      <p className="text-body-md text-dark-on-surface-variant">Data tidak dapat ditampilkan. Panel lain tetap dapat digunakan.</p>
      {error.digest && <span className="kbd">REF {error.digest}</span>}
      <button type="button" onClick={reset} className={btnPrimary}>
        <Icon name="refresh" className="text-[18px]" />Coba lagi
      </button>
    </div>
  );
}

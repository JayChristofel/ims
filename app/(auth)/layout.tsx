import type { ReactNode } from "react";
import { FRONTS, FRONT_META } from "@/lib/domain";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="tactical-grid flex min-h-screen w-full flex-col justify-between p-gutter-xl">
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-headline-lg text-dark-primary" aria-hidden="true">
            shield_lock
          </span>
          <div className="flex flex-col">
            <span className="font-headline text-title-md tracking-wide text-dark-on-surface">LENSA</span>
            <span className="font-mono text-mono-sm text-dark-on-surface-variant">SISTEM INTELIJEN TERPADU</span>
          </div>
        </div>
      </header>

      <main className="mx-auto my-gutter-xl w-full max-w-md">{children}</main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-gutter-md border-t border-dark-outline-variant pt-gutter-md text-dark-on-surface-variant">
        <span className="font-mono text-mono-sm">LENSA COMMAND CENTER • PUSAT PENGELOLAAN INTELIJEN TERPADU</span>
        <div className="flex items-center gap-gutter-md">
          {FRONTS.map((f) => (
            <span key={f} className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm">
              <span className={`h-2 w-2 rounded-full ${FRONT_META[f].dot}`} aria-hidden="true" />
              <span>{f.toUpperCase()}</span>
            </span>
          ))}
        </div>
      </footer>
    </div>
  );
}

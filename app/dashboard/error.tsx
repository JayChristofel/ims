"use client";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="flex max-w-xl flex-col gap-gutter-md rounded-md border border-dark-error-container bg-dark-surface-container p-gutter-xl">
      <div className="flex items-center gap-gutter-sm">
        <span className="material-symbols-outlined text-headline-lg text-dark-error" aria-hidden="true">error</span>
        <h1 className="font-headline text-headline-md text-dark-on-surface">Terjadi kesalahan pada panel ini</h1>
      </div>
      <p className="text-body-sm text-dark-on-surface-variant">
        Data tidak dapat ditampilkan. Panel lain tetap dapat digunakan.
        {error.digest && <span className="ml-gutter-xs font-mono text-mono-sm">Ref: {error.digest}</span>}
      </p>
      <button type="button" onClick={reset} className="w-fit rounded bg-dark-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-dark-on-primary hover:bg-dark-primary-container hover:text-dark-on-primary-container">
        Coba lagi
      </button>
    </div>
  );
}

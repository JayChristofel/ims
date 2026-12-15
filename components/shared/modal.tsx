"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Dialog modal berbasis <dialog> native: focus trap, Esc, dan aria-modal bawaan browser. */
export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className="m-auto w-full max-w-lg rounded-lg border border-dark-outline-variant bg-dark-surface-container p-0 text-dark-on-surface backdrop:bg-black/60"
    >
      {open && (
        <div className="flex flex-col gap-gutter-lg p-gutter-xl">
          <header className="flex items-center justify-between border-b border-dark-outline-variant pb-gutter-md">
            <h2 className="font-headline text-headline-md text-dark-on-surface">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Tutup" className="inline-flex h-8 w-8 items-center justify-center rounded border border-dark-outline-variant bg-dark-surface-container-high hover:bg-dark-surface-container-highest">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">close</span>
            </button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}

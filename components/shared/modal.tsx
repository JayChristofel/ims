"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconButton } from "@/components/ui/button";

/** Dialog modal berbasis <dialog> native: focus trap, Esc, dan aria-modal bawaan browser. */
export function Modal({ open, title, onClose, children, wide = false }: { open: boolean; title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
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
      className={`m-auto w-[calc(100%-1rem)] sm:w-[calc(100%-2rem)] ${wide ? "max-w-2xl" : "max-w-lg"} rounded-2xl border border-white/10 bg-[linear-gradient(180deg,rgba(21,29,46,0.97),rgba(9,13,22,0.98))] p-0 text-dark-on-surface shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9),0_0_0_1px_rgba(103,232,249,0.06)] backdrop:bg-[#02040a]/75 backdrop:backdrop-blur-sm`}
    >
      {open && (
        <div className="flex max-h-[92dvh] flex-col sm:max-h-[85vh]">
          <header className="flex items-center justify-between gap-gutter-md border-b border-white/[0.07] px-gutter-lg py-gutter-md sm:px-gutter-xl sm:py-gutter-lg">
            <div className="flex flex-col">
              <span className="eyebrow !text-dark-primary">LENSA · Input</span>
              <h2 className="font-display text-[19px] font-semibold text-dark-on-surface">{title}</h2>
            </div>
            <IconButton icon="close" label="Tutup" onClick={onClose} className="bg-white/[0.04] hover:bg-white/10" />
          </header>
          <div className="overflow-y-auto px-gutter-lg py-gutter-lg sm:px-gutter-xl">{children}</div>
        </div>
      )}
    </dialog>
  );
}

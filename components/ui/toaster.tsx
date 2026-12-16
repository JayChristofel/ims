"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useToastStore, type ToastKind } from "@/stores/toast-store";

const STYLE: Record<ToastKind, { icon: string; box: string; tone: string }> = {
  success: { icon: "check_circle", box: "border-emerald-400/40", tone: "text-emerald-300" },
  error: { icon: "error", box: "border-red-400/50", tone: "text-red-300" },
  info: { icon: "info", box: "border-amber-300/40", tone: "text-amber-300" },
};

const onFullscreen = (cb: () => void) => {
  document.addEventListener("fullscreenchange", cb);
  return () => document.removeEventListener("fullscreenchange", cb);
};

/** Tumpukan notifikasi: bawah layar di ponsel, pojok kanan bawah di desktop. */
export function Toaster() {
  const { toasts, dismiss } = useToastStore();
  // Saat sebuah panel tampil layar penuh, hanya isinya yang terlihat → toast dipindahkan ke dalamnya.
  const fullscreen = useSyncExternalStore(onFullscreen, () => document.fullscreenElement, () => null);
  const stack = (
    // Wadah selalu ada agar pembaca layar mengumumkan pesan baru.
    <div role="status" className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex flex-col gap-gutter-sm sm:left-auto sm:right-4 sm:bottom-4 sm:w-96 print:hidden">
      {toasts.map((t) => (
        <div key={t.id} className={cn("animate-fade-up pointer-events-auto flex items-start gap-gutter-sm rounded-xl border bg-[#0b111d]/95 py-gutter-sm pl-gutter-md pr-gutter-xs shadow-[0_20px_50px_-15px_rgba(0,0,0,0.9)] backdrop-blur-md", STYLE[t.kind].box)}>
          <Icon name={STYLE[t.kind].icon} className={cn("mt-0.5 text-[20px]", STYLE[t.kind].tone)} />
          <p className="min-w-0 flex-1 py-0.5 text-body-sm text-dark-on-surface">{t.message}</p>
          <button type="button" onClick={() => dismiss(t.id)} aria-label="Tutup notifikasi" className="rounded-md p-1 text-dark-on-surface-variant hover:bg-white/[0.06] hover:text-dark-on-surface">
            <Icon name="close" className="text-[16px]" />
          </button>
        </div>
      ))}
    </div>
  );
  return fullscreen ? createPortal(stack, fullscreen) : stack;
}

import { create } from "zustand";

export type ToastKind = "success" | "error" | "info";
export interface Toast { id: number; kind: ToastKind; message: string }

/** Sukses & info hilang sendiri; kegagalan tetap tampil sampai ditutup. */
const TTL_MS = 4000;
const timers = new Map<number, ReturnType<typeof setTimeout>>();
let nextId = 0;

export const useToastStore = create<{ toasts: Toast[]; dismiss: (id: number) => void }>((set) => ({
  toasts: [],
  dismiss: (id) => {
    clearTimeout(timers.get(id));
    timers.delete(id);
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
}));

export function toast(kind: ToastKind, message: string) {
  const { toasts, dismiss } = useToastStore.getState();
  // Pesan yang sama (mis. centang izin berulang) tidak ditumpuk, hanya diperpanjang waktunya.
  const id = toasts.find((t) => t.kind === kind && t.message === message)?.id ?? ++nextId;
  useToastStore.setState((s) => ({ toasts: [...s.toasts.filter((t) => t.id !== id), { id, kind, message }].slice(-4) }));
  clearTimeout(timers.get(id));
  if (kind !== "error") timers.set(id, setTimeout(() => dismiss(id), TTL_MS));
}

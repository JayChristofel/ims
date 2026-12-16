import { create } from "zustand";
import type { Front } from "@/lib/domain";
import type { Target } from "@/lib/targets";

interface TargetState {
  /** Sasaran terpilih per front; kosong = tanpa filter. */
  selected: Record<Front, Target[]>;
  toggle: (front: Front, target: Target) => void;
  clear: (front: Front) => void;
}

export const useTargetStore = create<TargetState>((set) => ({
  selected: { politik: [], bersenjata: [], clandestine: [] },
  toggle: (front, target) =>
    set((s) => {
      const list = s.selected[front];
      const next = list.some((t) => t.key === target.key) ? list.filter((t) => t.key !== target.key) : [...list, target];
      return { selected: { ...s.selected, [front]: next } };
    }),
  clear: (front) => set((s) => ({ selected: { ...s.selected, [front]: [] } })),
}));

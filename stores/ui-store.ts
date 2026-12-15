import { create } from "zustand";
import { FRONTS, SOURCES, type Front, type Source } from "@/lib/domain";

interface UiState {
  /** Front aktif — dipertahankan lintas pergantian panel. */
  activeFront: Front;
  sidebarCollapsed: boolean;
  /** Sumber input yang aktif (6 checkbox di sidebar). */
  sources: Source[];
  search: string;
  detailOpen: boolean;
  setFront: (f: Front) => void;
  toggleSidebar: () => void;
  toggleSource: (s: Source) => void;
  resetSources: () => void;
  setSearch: (q: string) => void;
  openDetail: () => void;
  closeDetail: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeFront: FRONTS[0],
  sidebarCollapsed: false,
  sources: [...SOURCES],
  search: "",
  detailOpen: false,
  setFront: (activeFront) => set({ activeFront }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  toggleSource: (src) =>
    set((s) => ({
      sources: s.sources.includes(src) ? s.sources.filter((x) => x !== src) : [...s.sources, src],
    })),
  resetSources: () => set({ sources: [...SOURCES] }),
  setSearch: (search) => set({ search }),
  openDetail: () => set({ detailOpen: true }),
  closeDetail: () => set({ detailOpen: false }),
}));

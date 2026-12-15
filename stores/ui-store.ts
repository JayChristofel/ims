import { create } from "zustand";
import { FRONTS, SOURCES, type Front, type Source } from "@/lib/domain";

interface UiState {
  /** Front aktif — dipertahankan lintas pergantian panel. */
  activeFront: Front;
  /** Sidebar desktop (≥ lg) diciutkan ke ikon. */
  sidebarCollapsed: boolean;
  /** Laci navigasi di layar < lg (ponsel/tablet). */
  mobileNavOpen: boolean;
  /** Sumber input yang aktif (3 checkbox di sidebar). */
  sources: Source[];
  search: string;
  detailOpen: boolean;
  setFront: (f: Front) => void;
  toggleSidebar: () => void;
  setMobileNav: (open: boolean) => void;
  toggleSource: (s: Source) => void;
  resetSources: () => void;
  setSearch: (q: string) => void;
  openDetail: () => void;
  closeDetail: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeFront: FRONTS[0],
  sidebarCollapsed: false,
  mobileNavOpen: false,
  sources: [...SOURCES],
  search: "",
  detailOpen: false,
  setFront: (activeFront) => set({ activeFront }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileNav: (mobileNavOpen) => set({ mobileNavOpen }),
  toggleSource: (src) =>
    set((s) => ({
      sources: s.sources.includes(src) ? s.sources.filter((x) => x !== src) : [...s.sources, src],
    })),
  resetSources: () => set({ sources: [...SOURCES] }),
  setSearch: (search) => set({ search }),
  openDetail: () => set({ detailOpen: true }),
  closeDetail: () => set({ detailOpen: false }),
}));

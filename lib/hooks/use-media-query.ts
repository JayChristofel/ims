"use client";

import { useSyncExternalStore } from "react";

/** true bila media query cocok. Di server (SSR) selalu `false`. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Breakpoint desktop (Tailwind `lg`, 1024px): sidebar tetap; di bawahnya sidebar menjadi laci. */
export const DESKTOP_QUERY = "(min-width: 1024px)";
export const useIsDesktop = () => useMediaQuery(DESKTOP_QUERY);

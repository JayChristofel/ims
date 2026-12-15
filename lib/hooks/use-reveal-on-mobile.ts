"use client";

import { useRef } from "react";
import { useIsDesktop } from "./use-media-query";

/**
 * Pola master–detail: di desktop daftar & detail berdampingan; di ponsel bertumpuk, jadi setelah memilih
 * item, panggil `reveal()` untuk menggulir ke panel detail (pasang `ref` di panel detail).
 */
export function useRevealOnMobile<T extends HTMLElement = HTMLElement>() {
  const ref = useRef<T>(null);
  const isDesktop = useIsDesktop();
  const reveal = () => {
    if (isDesktop) return;
    requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  return { ref, reveal, isDesktop };
}

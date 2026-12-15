"use client";

import { useEffect } from "react";
import type { Front } from "@/lib/domain";
import { useUiStore } from "@/stores/ui-store";

/** Menyelaraskan front aktif di store dengan segmen URL (URL = sumber kebenaran pada halaman panel). */
export function FrontSync({ front }: { front: Front }) {
  const setFront = useUiStore((s) => s.setFront);
  useEffect(() => setFront(front), [front, setFront]);
  return null;
}

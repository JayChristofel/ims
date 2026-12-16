"use client";

import { Icon } from "@/components/ui/icon";
import { useTargetStore } from "@/stores/target-store";
import { useUiStore } from "@/stores/ui-store";

/** Pengingat bahwa data di halaman sedang disaring, dengan jalan keluar. */
export function TargetBanner() {
  const front = useUiStore((s) => s.activeFront);
  const selected = useTargetStore((s) => s.selected[front]);
  const clear = useTargetStore((s) => s.clear);
  if (selected.length === 0) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-gutter-sm rounded-xl border border-cyan-300/25 bg-cyan-400/[0.07] px-gutter-md py-gutter-sm text-body-sm text-cyan-100">
      <Icon name="filter_alt" className="text-[18px]" />
      <span className="min-w-0 flex-1">Disaring ke sasaran: <strong>{selected.map((t) => t.label).join(", ")}</strong>. Laporan harian kompilasi front tidak ikut disaring.</span>
      <button type="button" onClick={() => clear(front)} className="font-label text-label-sm text-dark-primary underline">Hapus filter</button>
    </div>
  );
}

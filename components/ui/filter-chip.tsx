import { cn } from "@/lib/utils";
import { Icon } from "./icon";

const TONE = {
  cyan: "border-cyan-300/30 bg-cyan-400/10 text-cyan-100",
  amber: "border-amber-300/30 bg-amber-400/10 text-amber-100",
  red: "border-red-300/30 bg-red-400/10 text-red-100",
} as const;

/** Chip filter aktif yang bisa dihapus (klik = hapus filter). */
export function FilterChip({ label, removeLabel, onRemove, tone = "cyan" }: { label: string; removeLabel: string; onRemove: () => void; tone?: keyof typeof TONE }) {
  return (
    <button type="button" onClick={onRemove} className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-body-sm", TONE[tone])}>
      {label} <Icon name="close" className="text-[15px]" />
      <span className="sr-only">{removeLabel}</span>
    </button>
  );
}

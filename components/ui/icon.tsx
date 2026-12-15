import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/**
 * Ikon Material Symbols. Dekoratif secara default (aria-hidden) — beri label pada elemen induknya.
 * Ukuran lewat className, mis. `text-[18px]`.
 */
export function Icon({ name, className, style }: { name: string; className?: string; style?: CSSProperties }) {
  return (
    <span className={cn("material-symbols-outlined", className)} style={style} aria-hidden="true">
      {name}
    </span>
  );
}

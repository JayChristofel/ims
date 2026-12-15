import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Pembungkus tabel data yang responsif: di layar sempit tabel digulir horizontal di dalam kartunya
 * (halaman tidak ikut melebar). `minWidth` menjaga kolom tetap terbaca.
 */
export function TableScroll({ minWidth, className, tableClassName, children, label }: { minWidth?: number; className?: string; tableClassName?: string; children: ReactNode; label?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)} role={label ? "region" : undefined} aria-label={label} tabIndex={label ? 0 : undefined}>
      <table className={cn("data-table", tableClassName)} style={minWidth ? { minWidth } : undefined}>
        {children}
      </table>
    </div>
  );
}

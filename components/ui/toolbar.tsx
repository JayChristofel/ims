import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Bilah filter/aksi di atas konten panel. Default: item membungkus ke baris baru di layar sempit.
 * `scrollOnMobile`: di ponsel menjadi satu baris yang bisa digeser (untuk toolbar dengan banyak tombol).
 */
export function Toolbar({ label, children, className, scrollOnMobile = false }: { label: string; children: ReactNode; className?: string; scrollOnMobile?: boolean }) {
  return (
    <div
      role="toolbar"
      aria-label={label}
      className={cn(
        "surface flex flex-wrap items-center gap-gutter-sm px-gutter-md py-gutter-sm",
        scrollOnMobile && "no-scrollbar flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible [&>*]:shrink-0",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Kelompok aksi utama di ujung kanan toolbar; di ponsel memenuhi lebar dan tombolnya berbagi rata. */
export function ToolbarActions({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex w-full gap-gutter-sm sm:ml-auto sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none", className)}>{children}</div>;
}

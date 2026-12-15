import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Kartu konten bertajuk (grafik, ringkasan, daftar kecil): judul 15px, subjudul, dan slot `actions`
 * (legenda/tombol) di kanan yang turun ke bawah judul di layar sempit.
 * Untuk panel berkepala garis (header + body terpisah) gunakan <Panel>.
 */
export function Card({
  title,
  subtitle,
  actions,
  children,
  className,
  headerClassName,
  label,
  as: Tag = "section",
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  headerClassName?: string;
  /** aria-label section (default: tidak ada). */
  label?: string;
  as?: "section" | "article" | "div" | "aside";
}) {
  return (
    <Tag aria-label={label} className={cn("surface flex min-w-0 flex-col gap-gutter-sm p-gutter-lg", className)}>
      {(title || actions) && (
        <header className={cn("flex flex-wrap items-baseline justify-between gap-gutter-sm", headerClassName)}>
          <div className="min-w-0">
            {title && <h2 className="font-display text-[15px] font-semibold text-dark-on-surface">{title}</h2>}
            {subtitle && <p className="text-body-sm text-dark-on-surface-variant">{subtitle}</p>}
          </div>
          {actions}
        </header>
      )}
      {children}
    </Tag>
  );
}

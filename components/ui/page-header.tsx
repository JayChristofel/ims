import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Kepala halaman: eyebrow (konteks), judul display, deskripsi, dan aksi di kanan. */
export function PageHeader({
  eyebrow,
  title,
  description,
  icon,
  actions,
  badge,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  icon?: string;
  actions?: ReactNode;
  badge?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("animate-fade-up flex flex-wrap items-end justify-between gap-gutter-lg", className)}>
      <div className="flex min-w-0 items-start gap-gutter-md">
        {icon && (
          <span className="icon-tile mt-1 h-11 w-11 shrink-0" aria-hidden="true">
            <span className="material-symbols-outlined text-[24px]">{icon}</span>
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-display text-[28px] font-semibold leading-9 tracking-tight text-dark-on-surface">{title}</h1>
            {badge}
          </div>
          {description && <p className="max-w-3xl text-pretty text-body-md text-dark-on-surface-variant">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-gutter-sm">{actions}</div>}
    </header>
  );
}

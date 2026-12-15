import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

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
    <header className={cn("animate-fade-up flex flex-wrap items-end justify-between gap-gutter-md sm:gap-gutter-lg", className)}>
      <div className="flex min-w-0 items-start gap-gutter-md">
        {icon && (
          <span className="icon-tile mt-1 h-10 w-10 shrink-0 sm:h-11 sm:w-11" aria-hidden="true">
            <Icon name={icon} className="text-[22px] sm:text-[24px]" />
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-display text-[23px] font-semibold leading-8 tracking-tight text-dark-on-surface sm:text-[28px] sm:leading-9">{title}</h1>
            {badge}
          </div>
          {description && <p className="max-w-3xl text-pretty text-body-md text-dark-on-surface-variant">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex w-full flex-wrap items-center gap-gutter-sm sm:w-auto">{actions}</div>}
    </header>
  );
}

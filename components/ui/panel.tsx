import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Kontainer kaca standar. `hud` menambahkan siku sudut taktis. */
export function Panel({
  title,
  icon,
  eyebrow,
  actions,
  children,
  className,
  bodyClassName,
  hud = false,
  as: Tag = "section",
  ...rest
}: {
  title?: ReactNode;
  icon?: string;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  hud?: boolean;
  as?: "section" | "article" | "div" | "aside";
  "aria-label"?: string;
  "aria-live"?: "polite";
}) {
  const hasHead = title || actions || eyebrow;
  return (
    <Tag className={cn("surface animate-fade-up flex flex-col", hud && "hud", className)} {...rest}>
      {hasHead && (
        <header className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-white/[0.06] px-gutter-xl py-gutter-md">
          <div className="flex min-w-0 items-center gap-gutter-sm">
            {icon && <span className="material-symbols-outlined text-[20px] text-dark-primary" aria-hidden="true">{icon}</span>}
            <div className="flex min-w-0 flex-col">
              {eyebrow && <span className="eyebrow">{eyebrow}</span>}
              {title && <h2 className="truncate font-display text-[16px] font-semibold tracking-wide text-dark-on-surface">{title}</h2>}
            </div>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-gutter-sm">{actions}</div>}
        </header>
      )}
      <div className={cn("flex-1 p-gutter-xl", bodyClassName)}>{children}</div>
    </Tag>
  );
}

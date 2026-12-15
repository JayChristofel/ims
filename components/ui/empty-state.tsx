import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({ icon = "inbox", title, description, action, className }: { icon?: string; title: string; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-gutter-sm px-gutter-xl py-section text-center", className)}>
      <span className="icon-tile h-12 w-12" aria-hidden="true">
        <span className="material-symbols-outlined text-[26px]">{icon}</span>
      </span>
      <p className="font-display text-[15px] font-semibold text-dark-on-surface">{title}</p>
      {description && <p className="max-w-sm text-body-sm text-dark-on-surface-variant">{description}</p>}
      {action}
    </div>
  );
}

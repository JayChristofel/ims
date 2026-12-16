import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export function EmptyState({ icon = "inbox", title, description, action, className }: { icon?: string; title: string; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-gutter-sm px-gutter-lg py-section text-center sm:px-gutter-xl", className)}>
      <span className="icon-tile h-12 w-12" aria-hidden="true">
        <Icon name={icon} className="text-[24px]" />
      </span>
      <p className="font-display text-[15px] font-semibold text-dark-on-surface">{title}</p>
      {description && <p className="max-w-sm text-body-sm text-dark-on-surface-variant">{description}</p>}
      {action}
    </div>
  );
}

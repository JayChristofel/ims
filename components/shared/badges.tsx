import {
  CLASSIFICATION_META,
  FRONT_META,
  SOURCE_META,
  type Classification,
  type Front,
  type Source,
  type ThreatLevel,
} from "@/lib/domain";
import { cn } from "@/lib/utils";

export function FrontBadge({ front, className }: { front: Front; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs font-label text-label-sm", FRONT_META[front].badgeClass, className)}>
      {FRONT_META[front].badge}
    </span>
  );
}

export function SourceBadge({ source, className }: { source: Source; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded border border-dark-outline-variant bg-dark-surface-container-high px-gutter-sm py-gutter-xs font-label text-label-sm text-dark-on-surface-variant", className)}>
      {SOURCE_META[source].label}
    </span>
  );
}

const CLASS_STYLE: Record<Classification, string> = {
  biasa: "bg-dark-surface-container-high text-dark-on-surface-variant",
  terbatas: "bg-dark-secondary-container text-dark-on-secondary-container",
  rahasia: "bg-dark-clandestine-container text-dark-on-clandestine-container",
  sangat_rahasia: "bg-dark-bersenjata-container text-dark-on-bersenjata-container",
};

export function ClassificationBadge({ level, className }: { level: Classification; className?: string }) {
  const m = CLASSIFICATION_META[level];
  return (
    <span className={cn("inline-flex items-center rounded border border-dark-outline-variant px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums", CLASS_STYLE[level], className)}>
      {m.label} ({m.level})
    </span>
  );
}

const THREAT: Record<ThreatLevel, { label: string; cls: string }> = {
  low: { label: "RENDAH", cls: "bg-dark-secondary-container text-dark-on-secondary-container" },
  medium: { label: "SEDANG", cls: "bg-dark-clandestine-container text-dark-on-clandestine-container" },
  high: { label: "TINGGI", cls: "bg-dark-bersenjata-container text-dark-on-bersenjata-container" },
  critical: { label: "KRITIS", cls: "bg-dark-error text-dark-on-error" },
};

export function ThreatLevelBadge({ level, className }: { level: ThreatLevel; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded px-gutter-sm py-gutter-xs font-label text-label-sm", THREAT[level].cls, className)}>
      {THREAT[level].label}
    </span>
  );
}

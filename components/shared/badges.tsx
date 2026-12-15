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

const pill = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-label text-label-sm";

const FRONT_PILL: Record<Front, string> = {
  politik: "border-violet-400/30 bg-violet-500/10 text-violet-200",
  bersenjata: "border-red-400/30 bg-red-500/10 text-red-200",
  clandestine: "border-amber-400/30 bg-amber-500/10 text-amber-200",
};

export function FrontBadge({ front, className }: { front: Front; className?: string }) {
  return (
    <span className={cn(pill, FRONT_PILL[front], className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full shadow-[0_0_8px_currentColor]", FRONT_META[front].dot)} aria-hidden="true" />
      {FRONT_META[front].badge}
    </span>
  );
}

export function SourceBadge({ source, className }: { source: Source; className?: string }) {
  return <span className={cn(pill, "border-white/10 bg-white/[0.04] text-dark-on-surface-variant", className)}>{SOURCE_META[source].label}</span>;
}

const CLASS_STYLE: Record<Classification, string> = {
  biasa: "border-slate-400/25 bg-slate-400/10 text-slate-300",
  terbatas: "border-sky-400/30 bg-sky-500/10 text-sky-200",
  rahasia: "border-amber-400/35 bg-amber-500/10 text-amber-200",
  sangat_rahasia: "border-red-400/40 bg-red-500/15 text-red-200",
};

export function ClassificationBadge({ level, className }: { level: Classification; className?: string }) {
  const m = CLASSIFICATION_META[level];
  return (
    <span className={cn(pill, "font-mono tracking-wide", CLASS_STYLE[level], className)}>
      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">{m.level >= 3 ? "lock" : "shield"}</span>
      {m.label.toUpperCase()} · {m.level}
    </span>
  );
}

const THREAT: Record<ThreatLevel, { label: string; cls: string; bars: number }> = {
  low: { label: "RENDAH", cls: "border-emerald-400/30 bg-emerald-500/10 text-emerald-200", bars: 1 },
  medium: { label: "SEDANG", cls: "border-amber-400/30 bg-amber-500/10 text-amber-200", bars: 2 },
  high: { label: "TINGGI", cls: "border-orange-400/35 bg-orange-500/15 text-orange-200", bars: 3 },
  critical: { label: "KRITIS", cls: "border-red-400/45 bg-red-500/20 text-red-100 shadow-[0_0_16px_-4px_rgba(248,113,113,0.7)]", bars: 4 },
};

export function ThreatLevelBadge({ level, className }: { level: ThreatLevel; className?: string }) {
  const t = THREAT[level];
  return (
    <span className={cn(pill, t.cls, className)}>
      <span className="flex items-end gap-px" aria-hidden="true">
        {[1, 2, 3, 4].map((b) => (
          <span key={b} className={cn("w-[3px] rounded-sm bg-current", b <= t.bars ? "opacity-100" : "opacity-25")} style={{ height: 3 + b * 2 }} />
        ))}
      </span>
      {t.label}
    </span>
  );
}

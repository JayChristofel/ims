import { cn } from "@/lib/utils";

/** Tanda LENSA: lensa/radar dengan sapuan. Dekoratif — nama aplikasi selalu ditulis di sebelahnya. */
export function LensaMark({ className, animated = false }: { className?: string; animated?: boolean }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("h-9 w-9", className)} aria-hidden="true">
      <defs>
        <linearGradient id="lensa-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a5f3fc" />
          <stop offset="0.55" stopColor="#22d3ee" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
        <radialGradient id="lensa-core" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#67e8f9" stopOpacity="0.55" />
          <stop offset="1" stopColor="#67e8f9" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="11" fill="#07101c" stroke="url(#lensa-g)" strokeOpacity="0.6" />
      <circle cx="20" cy="20" r="13" fill="url(#lensa-core)" />
      <circle cx="20" cy="20" r="11" fill="none" stroke="url(#lensa-g)" strokeWidth="1.6" />
      <circle cx="20" cy="20" r="6.5" fill="none" stroke="#67e8f9" strokeOpacity="0.55" strokeWidth="1" />
      <g className={animated ? "animate-radar" : undefined}>
        <path d="M20 20 L20 9 A11 11 0 0 1 29.5 14.5 Z" fill="#22d3ee" fillOpacity="0.35" />
      </g>
      <circle cx="20" cy="20" r="2.2" fill="#ecfeff" />
      <circle cx="26.5" cy="13.5" r="1.4" fill="#f472b6" />
    </svg>
  );
}

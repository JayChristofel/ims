import { THREAT_META, type ThreatLevel } from "@/lib/domain";
import { cn } from "@/lib/utils";

/** Warna tingkat ancaman (dipakai cincin avatar, chip, dan grafik). */
export const THREAT_HEX: Record<ThreatLevel, string> = { low: "#34d399", medium: "#fbbf24", high: "#fb923c", critical: "#f43f5e" };

export const initialsOf = (name: string) =>
  name.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";

/**
 * Avatar profil: foto (bila ada) atau inisial, dengan cincin.
 * - `level`: cincin progres sesuai tingkat ancaman (warna + panjang busur).
 * - `ring`: cincin penuh warna tertentu (mis. warna jalur orang di Mapping Pergerakan).
 */
export function ProfileAvatar({ name, photo, level, ring, size = 44, className }: { name: string; photo?: string | null; level?: ThreatLevel; ring?: string; size?: number; className?: string }) {
  const hex = level ? THREAT_HEX[level] : (ring ?? "rgba(255,255,255,0.2)");
  const stroke = size >= 40 ? 2.5 : 2;
  const r = size / 2 - stroke, c = 2 * Math.PI * r;
  const inner = size - (size >= 40 ? 9 : 7);
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={hex} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={level ? `${(THREAT_META[level].rank / 4) * c} ${c}` : undefined} style={{ filter: `drop-shadow(0 0 4px ${hex})` }} />
      </svg>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URL foto profil; tidak perlu optimasi next/image
        <img src={photo} alt="" className="rounded-full object-cover" style={{ width: inner, height: inner }} />
      ) : (
        <span className="flex items-center justify-center rounded-full bg-gradient-to-br from-slate-700 to-slate-900 font-display font-bold text-white" style={{ width: inner, height: inner, fontSize: size * 0.32 }}>
          {initialsOf(name)}
        </span>
      )}
    </span>
  );
}

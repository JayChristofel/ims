import type { ReactNode } from "react";
import { LensaMark } from "@/components/ui/logo";
import { FRONTS, FRONT_META } from "@/lib/domain";
import { Icon } from "@/components/ui/icon";

/** Radar dekoratif: cincin, sapuan berputar, dan blip per front. */
function Radar() {
  const blips = [
    { x: 128, y: 92, c: "#8b5cf6", d: "0s" },
    { x: 262, y: 150, c: "#ef4444", d: "1.1s" },
    { x: 182, y: 268, c: "#f59e0b", d: "2.2s" },
    { x: 96, y: 210, c: "#22d3ee", d: "0.6s" },
    { x: 238, y: 78, c: "#22d3ee", d: "1.7s" },
  ];
  return (
    <svg viewBox="0 0 360 360" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="rad-bg" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#22d3ee" stopOpacity="0.14" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rad-sweep" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#22d3ee" stopOpacity="0" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      <circle cx="180" cy="180" r="176" fill="url(#rad-bg)" />
      {[44, 88, 132, 176].map((r) => <circle key={r} cx="180" cy="180" r={r} fill="none" stroke="#67e8f9" strokeOpacity={r === 176 ? 0.35 : 0.14} />)}
      <line x1="4" y1="180" x2="356" y2="180" stroke="#67e8f9" strokeOpacity="0.1" />
      <line x1="180" y1="4" x2="180" y2="356" stroke="#67e8f9" strokeOpacity="0.1" />
      {Array.from({ length: 72 }).map((_, i) => {
        const a = (i / 72) * Math.PI * 2, long = i % 6 === 0;
        return <line key={i} x1={180 + Math.cos(a) * (long ? 164 : 170)} y1={180 + Math.sin(a) * (long ? 164 : 170)} x2={180 + Math.cos(a) * 176} y2={180 + Math.sin(a) * 176} stroke="#67e8f9" strokeOpacity={long ? 0.5 : 0.2} />;
      })}
      <g className="animate-radar" style={{ transformOrigin: "180px 180px" }}>
        <path d="M180 180 L356 180 A176 176 0 0 0 304.5 55.5 Z" fill="url(#rad-sweep)" />
        <line x1="180" y1="180" x2="356" y2="180" stroke="#a5f3fc" strokeOpacity="0.8" />
      </g>
      {blips.map((b, i) => (
        <g key={i}>
          <circle cx={b.x} cy={b.y} r="10" fill={b.c} opacity="0.25">
            <animate attributeName="r" values="4;16;4" dur="3.2s" begin={b.d} repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.5;0;0.5" dur="3.2s" begin={b.d} repeatCount="indefinite" />
          </circle>
          <circle cx={b.x} cy={b.y} r="3.5" fill={b.c} />
        </g>
      ))}
      <circle cx="180" cy="180" r="4" fill="#ecfeff" />
    </svg>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen w-full flex-col">
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between gap-gutter-md px-gutter-xl py-gutter-lg">
        <div className="flex items-center gap-gutter-md">
          <LensaMark className="h-10 w-10" animated />
          <div className="flex flex-col leading-none">
            <span className="font-display text-[22px] font-bold tracking-[0.24em] text-dark-on-surface">LENSA</span>
            <span className="mt-1 font-mono text-[10px] tracking-[0.2em] text-dark-on-surface-variant">SISTEM INTELIJEN TERPADU</span>
          </div>
        </div>
        <span className="hidden items-center gap-gutter-sm rounded-full border border-emerald-400/20 bg-emerald-500/[0.07] px-3 py-1 font-mono text-[10.5px] tracking-[0.14em] text-emerald-200 sm:inline-flex">
          <span className="pulse-dot" aria-hidden="true" /> KANAL AMAN · TLS
        </span>
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-center gap-section px-gutter-xl py-gutter-xl lg:grid-cols-[1.1fr_1fr]">
        <section className="hidden flex-col gap-gutter-xl lg:flex" aria-label="Tentang LENSA">
          <div className="flex flex-col gap-gutter-md">
            <span className="eyebrow">Command Center · Restricted Access</span>
            <h2 className="font-display text-[46px] font-bold leading-[1.05] tracking-tight text-dark-on-surface">
              Satu layar untuk <span className="text-gradient">seluruh gambaran</span> operasi.
            </h2>
            <p className="max-w-lg text-body-md leading-relaxed text-dark-on-surface-variant">
              Layanan Eksploitasi, Navigasi, Surveilans, dan Analisis: peta jaringan 3D, pelacakan pergerakan, profil entitas, dan laporan harian dalam satu sistem tertutup.
            </p>
          </div>
          <div className="flex items-center gap-gutter-xl">
            <div className="relative aspect-square w-72 shrink-0">
              <Radar />
            </div>
            <ul className="flex flex-col gap-gutter-md">
              {[
                { icon: "encrypted", t: "Enkripsi AES-256", d: "Lampiran & kanal data" },
                { icon: "verified_user", t: "MFA wajib", d: "TOTP untuk seluruh akun" },
                { icon: "policy", t: "Audit penuh", d: "Setiap akses tercatat" },
              ].map((x) => (
                <li key={x.t} className="flex items-center gap-gutter-md">
                  <span className="icon-tile h-10 w-10 shrink-0"><Icon name={x.icon} className="text-[20px]" /></span>
                  <span className="flex flex-col">
                    <span className="font-label text-label-lg text-dark-on-surface">{x.t}</span>
                    <span className="text-body-sm text-dark-on-surface-variant">{x.d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <div className="mx-auto w-full max-w-md">{children}</div>
      </main>

      <footer className="relative z-10 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-gutter-md border-t border-white/[0.06] px-gutter-xl py-gutter-md text-dark-on-surface-variant">
        <span className="font-mono text-[10.5px] tracking-[0.12em]">LENSA COMMAND CENTER · PUSAT PENGELOLAAN INTELIJEN TERPADU</span>
        <div className="flex items-center gap-gutter-md">
          {FRONTS.map((f) => (
            <span key={f} className="inline-flex items-center gap-gutter-xs font-mono text-[10.5px] tracking-[0.12em]">
              <span className={`h-2 w-2 rounded-full ${FRONT_META[f].dot}`} aria-hidden="true" />
              {f.toUpperCase()}
            </span>
          ))}
        </div>
      </footer>
    </div>
  );
}

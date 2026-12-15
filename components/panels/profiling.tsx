"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ProfileForm } from "@/components/forms/profile-form";
import { btnDanger, btnPrimary, btnSecondary, inputCls } from "@/components/forms/fields";
import { Attachments } from "@/components/forms/attachments";
import { ClassificationBadge, ThreatLevelBadge } from "@/components/shared/badges";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { EDGE_FX } from "@/lib/graph";
import { cn } from "@/lib/utils";
import { apiDelete } from "@/lib/client-api";
import { THREAT_LEVELS, THREAT_META, type Classification, type Front, type ProfileDetailDto, type ThreatLevel } from "@/lib/domain";
import { useProfile, useProfiles } from "@/lib/queries";

const EDGE_LABEL = { affiliation: "Afiliasi", communication: "Komunikasi", financial: "Finansial", kinship: "Kekerabatan", command: "Komando" } as const;

export const THREAT_HEX: Record<ThreatLevel, string> = { low: "#34d399", medium: "#fbbf24", high: "#fb923c", critical: "#f43f5e" };

const initialsOf = (name: string) =>
  name.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";

/** Avatar inisial dengan cincin progres sesuai tingkat ancaman (warna + panjang busur). */
function ThreatAvatar({ name, level, size = 44 }: { name: string; level: ThreatLevel; size?: number }) {
  const hex = THREAT_HEX[level];
  const r = size / 2 - 2.5, c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2.5" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={hex} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${(THREAT_META[level].rank / 4) * c} ${c}`} style={{ filter: `drop-shadow(0 0 4px ${hex})` }} />
      </svg>
      <span className="flex items-center justify-center rounded-full bg-gradient-to-br from-slate-700 to-slate-900 font-display font-bold text-white" style={{ width: size - 9, height: size - 9, fontSize: size * 0.32 }}>
        {initialsOf(name)}
      </span>
    </span>
  );
}

/** Mini relationship graph: node pusat + koneksi langsung (SVG, tanpa dependensi). */
function MiniGraph({ name, connections }: { name: string; connections: ProfileDetailDto["connections"] }) {
  const list = connections.slice(0, 10);
  const cx = 150, cy = 110, r = 78;
  return (
    <svg viewBox="0 0 300 220" role="img" aria-label={`Relasi langsung ${name}: ${connections.length} koneksi`} className="h-60 w-full rounded-xl border border-white/[0.07] bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.08),transparent_65%)]">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(103,232,249,0.12)" strokeDasharray="2 4" />
      <circle cx={cx} cy={cy} r={r * 0.5} fill="none" stroke="rgba(103,232,249,0.08)" />
      {list.map((c, i) => {
        const a = (i / Math.max(list.length, 1)) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * r * 1.4, y = cy + Math.sin(a) * r;
        const col = EDGE_FX[c.edgeType].color;
        return (
          <g key={`${c.nodeId}-${i}`}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke={col} strokeOpacity="0.6" strokeWidth="1.2" strokeDasharray={c.edgeType === "communication" ? "4 3" : undefined} />
            <circle cx={x} cy={y} r="9" fill={col} fillOpacity="0.15" />
            <circle cx={x} cy={y} r="4.5" fill={col} />
            <text x={x} y={y + (y > cy ? 19 : -12)} textAnchor="middle" fontSize="9" fill="#94a3b8">{c.label.length > 18 ? `${c.label.slice(0, 17)}…` : c.label}</text>
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r="18" fill="#22d3ee" fillOpacity="0.15" />
      <circle cx={cx} cy={cy} r="9" fill="#67e8f9" />
      <text x={cx} y={cy + 32} textAnchor="middle" fontSize="10" fontWeight="600" fill="#e2e8f0">{name.length > 24 ? `${name.slice(0, 23)}…` : name}</text>
    </svg>
  );
}

export function Profiling({ front, clearance, canWrite }: { front: Front; clearance: Classification; canWrite: boolean }) {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [threat, setThreat] = useState<ThreatLevel | "">("");
  const [selected, setSelected] = useState<string | null>(null);
  const [form, setForm] = useState<"new" | "edit" | null>(null);

  const list = useProfiles(front, q, threat);
  const activeId = selected ?? list.data?.[0]?.id ?? null;
  const detail = useProfile(activeId);

  const del = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/profiling/${id}`),
    onSuccess: async () => {
      setSelected(null);
      await qc.invalidateQueries({ queryKey: ["profiles"] });
    },
  });

  const p = detail.data;
  const counts = THREAT_LEVELS.map((t) => ({ t, n: list.data?.filter((x) => x.threatLevel === t).length ?? 0 }));

  return (
    <div className="grid gap-gutter-lg lg:grid-cols-[340px_1fr]">
      <section aria-label="Daftar profil" className="surface flex flex-col gap-gutter-md self-start p-gutter-md">
        <div className="flex flex-col gap-gutter-sm">
          <label className="relative flex items-center">
            <span className="material-symbols-outlined pointer-events-none absolute left-3 text-[18px] text-dark-on-surface-variant" aria-hidden="true">search</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Cari nama, alias, tag…" aria-label="Cari profil" className={cn(inputCls, "pl-9")} />
          </label>
          {/* Filter ancaman sebagai chip (sekaligus ringkasan jumlah). */}
          <div role="radiogroup" aria-label="Filter tingkat ancaman" className="flex flex-wrap gap-1.5">
            <button type="button" role="radio" aria-checked={threat === ""} onClick={() => setThreat("")} className={cn("rounded-full border px-2.5 py-1 font-label text-label-sm transition-colors", threat === "" ? "border-cyan-300/40 bg-cyan-400/15 text-dark-primary" : "border-white/10 text-dark-on-surface-variant hover:bg-white/[0.05]")}>
              Semua
            </button>
            {counts.map(({ t, n }) => (
              <button key={t} type="button" role="radio" aria-checked={threat === t} onClick={() => setThreat(t)} className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-label text-label-sm transition-colors", threat === t ? "bg-white/[0.08] text-dark-on-surface" : "border-white/10 text-dark-on-surface-variant hover:bg-white/[0.05]")} style={threat === t ? { borderColor: `${THREAT_HEX[t]}80` } : undefined}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: THREAT_HEX[t] }} aria-hidden="true" />
                {THREAT_META[t].label}
                {threat === "" && <span className="font-mono text-[10px] tabular-nums text-dark-outline">{n}</span>}
              </button>
            ))}
          </div>
          {canWrite && (
            <button type="button" onClick={() => setForm("new")} className={btnPrimary}>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">person_add</span> Profil Baru
            </button>
          )}
        </div>
        <div className="h-px bg-white/[0.06]" aria-hidden="true" />
        {list.isPending ? (
          <div className="flex flex-col gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : list.isError ? (
          <p role="alert" className="text-body-sm text-red-300">{list.error.message}</p>
        ) : list.data.length === 0 ? (
          <EmptyState icon="person_search" title="Belum ada profil" description="Tidak ada profil yang cocok pada front ini." className="py-gutter-xl" />
        ) : (
          <ul className="-mx-1 flex max-h-[calc(100vh-380px)] min-h-64 flex-col gap-1 overflow-y-auto px-1">
            {list.data.map((x) => {
              const on = x.id === activeId;
              return (
                <li key={x.id}>
                  <button type="button" onClick={() => setSelected(x.id)} aria-current={on ? "true" : undefined}
                    className={cn("relative flex w-full items-center gap-gutter-md rounded-xl border px-gutter-sm py-gutter-sm text-left transition-all", on ? "border-cyan-300/30 bg-gradient-to-r from-cyan-400/[0.12] to-transparent" : "border-transparent hover:bg-white/[0.04]")}>
                    {on && <span className="absolute -left-1 top-1/2 h-8 w-1 -translate-y-1/2 rounded-full bg-dark-primary shadow-[0_0_10px_#22d3ee]" aria-hidden="true" />}
                    <ThreatAvatar name={x.fullName} level={x.threatLevel} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-label text-label-lg text-dark-on-surface">{x.fullName}</span>
                      <span className="truncate text-body-sm text-dark-on-surface-variant">{x.aliases.length > 0 ? `a.k.a. ${x.aliases.join(", ")}` : "Tanpa alias"}</span>
                    </span>
                    <span className="font-mono text-[10px] tracking-wider" style={{ color: THREAT_HEX[x.threatLevel] }}>{THREAT_META[x.threatLevel].label.toUpperCase()}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label="Detail profil" aria-live="polite" className="surface hud overflow-hidden">
        {!activeId ? (
          <EmptyState icon="badge" title="Pilih profil" description="Pilih entitas di kiri untuk membuka dossier." />
        ) : detail.isPending ? (
          <div className="flex flex-col gap-gutter-md p-gutter-xl"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>
        ) : detail.isError || !p ? (
          <EmptyState icon="error" title="Profil tidak dapat dimuat" />
        ) : (
          <div className="flex flex-col">
            {/* Hero dossier */}
            <header className="relative flex flex-wrap items-start justify-between gap-gutter-lg border-b border-white/[0.06] p-gutter-xl" style={{ background: `radial-gradient(600px 200px at 0% 0%, ${THREAT_HEX[p.threatLevel]}1f, transparent 70%)` }}>
              <div className="flex items-center gap-gutter-lg">
                <ThreatAvatar name={p.fullName} level={p.threatLevel} size={76} />
                <div className="flex min-w-0 flex-col gap-gutter-sm">
                  <span className="eyebrow">Dossier Entitas · {p.id.slice(0, 8).toUpperCase()}</span>
                  <h2 className="font-display text-[28px] font-semibold leading-8 text-dark-on-surface">{p.fullName}</h2>
                  {p.aliases.length > 0 && <p className="text-body-sm text-dark-on-surface-variant">a.k.a. <span className="text-dark-on-surface">{p.aliases.join(" · ")}</span></p>}
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <ThreatLevelBadge level={p.threatLevel} />
                    <ClassificationBadge level={p.classification} />
                    {p.tags.map((t) => <span key={t} className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 font-mono text-[11px] text-dark-on-surface-variant">#{t}</span>)}
                  </div>
                </div>
              </div>
              {canWrite && (
                <div className="flex gap-gutter-sm">
                  <button type="button" onClick={() => setForm("edit")} className={btnSecondary}><span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>Ubah</button>
                  <button type="button" disabled={del.isPending} onClick={() => { if (confirm(`Hapus profil ${p.fullName}?`)) del.mutate(p.id); }} className={btnDanger}><span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>Hapus</button>
                </div>
              )}
            </header>

            <div className="grid grid-cols-3 divide-x divide-white/[0.06] border-b border-white/[0.06]">
              {[
                { l: "Relasi Langsung", v: p.connections.length, icon: "hub" },
                { l: "Titik Pergerakan", v: p.waypointCount, icon: "my_location" },
                { l: "Afiliasi", v: p.affiliations.length, icon: "groups" },
              ].map((s) => (
                <div key={s.l} className="flex items-center gap-gutter-md px-gutter-xl py-gutter-md">
                  <span className="material-symbols-outlined text-[22px] text-dark-primary" aria-hidden="true">{s.icon}</span>
                  <span className="flex flex-col">
                    <span className="font-display text-[22px] font-semibold tabular-nums text-dark-on-surface">{s.v}</span>
                    <span className="eyebrow !text-[9.5px]">{s.l}</span>
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-gutter-xl p-gutter-xl">
              {del.isError && <p role="alert" className="text-body-sm text-red-300">{del.error.message}</p>}
              <div className="flex flex-col gap-gutter-sm">
                <h3 className="eyebrow">Ringkasan</h3>
                <p className="whitespace-pre-wrap text-body-md leading-relaxed text-dark-on-surface">{p.bio || "—"}</p>
              </div>

              <div className="grid gap-gutter-lg xl:grid-cols-2">
                <Panel title={`Relasi Langsung (${p.connections.length})`} icon="hub">
                  {p.connections.length > 0 ? <MiniGraph name={p.fullName} connections={p.connections} /> : <p className="text-body-sm text-dark-on-surface-variant">Belum terhubung ke node pada Peta Jaringan.</p>}
                  <ul className="mt-gutter-md flex flex-col gap-1">
                    {p.connections.map((c, i) => (
                      <li key={`${c.nodeId}-${i}`} className="flex items-center gap-gutter-sm text-body-sm text-dark-on-surface-variant">
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: EDGE_FX[c.edgeType].color }} aria-hidden="true" />
                        <span className="font-mono text-[11px]">{c.direction === "out" ? "→" : "←"}</span>
                        <span className="truncate text-dark-on-surface">{c.label}</span>
                        <span className="ml-auto font-mono text-[10.5px]">{EDGE_LABEL[c.edgeType]}</span>
                      </li>
                    ))}
                  </ul>
                </Panel>
                <div className="flex flex-col gap-gutter-lg">
                  <Panel title="Afiliasi" icon="groups">
                    <ul className="flex flex-col gap-1.5">
                      {p.affiliations.length === 0 && <li className="text-body-sm text-dark-on-surface-variant">—</li>}
                      {p.affiliations.map((a, i) => (
                        <li key={i} className="flex items-center justify-between gap-gutter-sm rounded-lg bg-white/[0.02] px-gutter-sm py-1.5 text-body-sm">
                          <span className="text-dark-on-surface">{a.name}</span>
                          {a.role && <span className="rounded-full bg-white/[0.05] px-2 py-0.5 font-mono text-[10.5px] text-dark-on-surface-variant">{a.role}</span>}
                        </li>
                      ))}
                    </ul>
                  </Panel>
                  <Panel title="Timeline Aktivitas" icon="timeline">
                    <ol className="relative flex flex-col gap-gutter-md pl-gutter-lg before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-px before:bg-gradient-to-b before:from-cyan-400/60 before:to-transparent">
                      {p.timeline.length === 0 && <li className="text-body-sm text-dark-on-surface-variant">—</li>}
                      {[...p.timeline].sort((a, b) => b.date.localeCompare(a.date)).map((t, i) => (
                        <li key={i} className="relative flex flex-col">
                          <span className="absolute -left-[22px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[#0a0f19] bg-dark-primary shadow-[0_0_8px_#22d3ee]" aria-hidden="true" />
                          <time className="font-mono text-mono-sm tabular-nums text-dark-primary">{t.date}</time>
                          <span className="text-body-sm text-dark-on-surface">{t.text}</span>
                        </li>
                      ))}
                    </ol>
                  </Panel>
                </div>
              </div>

              <Attachments resourceType="entity_profiles" resourceId={p.id} front={p.front} classification={p.classification} canWrite={canWrite} />
            </div>
          </div>
        )}
      </section>

      <Modal open={form !== null} title={form === "edit" ? "Ubah Profil" : "Profil Entitas Baru"} onClose={() => setForm(null)}>
        <ProfileForm front={front} clearance={clearance} profile={form === "edit" ? p : undefined} onDone={(id) => { setForm(null); if (id) setSelected(id); }} />
      </Modal>
    </div>
  );
}

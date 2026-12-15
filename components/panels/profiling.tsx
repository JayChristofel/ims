"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ProfileForm } from "@/components/forms/profile-form";
import { btnSecondary, inputCls } from "@/components/forms/fields";
import { Attachments } from "@/components/forms/attachments";
import { ClassificationBadge, ThreatLevelBadge } from "@/components/shared/badges";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { apiDelete } from "@/lib/client-api";
import { THREAT_LEVELS, THREAT_META, type Classification, type Front, type ProfileDetailDto, type ThreatLevel } from "@/lib/domain";
import { useProfile, useProfiles } from "@/lib/queries";

const EDGE_LABEL = { affiliation: "Afiliasi", communication: "Komunikasi", financial: "Finansial", kinship: "Kekerabatan", command: "Komando" } as const;

/** Mini relationship graph: node pusat + koneksi langsung (SVG, tanpa dependensi). */
function MiniGraph({ name, connections }: { name: string; connections: ProfileDetailDto["connections"] }) {
  const list = connections.slice(0, 10);
  const cx = 150, cy = 110, r = 80;
  return (
    <svg viewBox="0 0 300 220" role="img" aria-label={`Relasi langsung ${name}: ${connections.length} koneksi`} className="h-56 w-full rounded border border-dark-outline-variant bg-dark-surface-container-low">
      {list.map((c, i) => {
        const a = (i / Math.max(list.length, 1)) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * r * 1.4, y = cy + Math.sin(a) * r;
        return (
          <g key={`${c.nodeId}-${i}`}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke="var(--color-dark-outline)" strokeWidth="1" strokeDasharray={c.edgeType === "communication" ? "4 3" : undefined} />
            <circle cx={x} cy={y} r="6" fill="var(--color-dark-secondary)" />
            <text x={x} y={y + (y > cy ? 17 : -10)} textAnchor="middle" fontSize="9" fill="var(--color-dark-on-surface-variant)">{c.label.length > 18 ? `${c.label.slice(0, 17)}…` : c.label}</text>
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r="11" fill="var(--color-dark-primary)" />
      <text x={cx} y={cy + 26} textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--color-dark-on-surface)">{name.length > 24 ? `${name.slice(0, 23)}…` : name}</text>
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
  return (
    <div className="grid gap-gutter-lg lg:grid-cols-[320px_1fr]">
      <section aria-label="Daftar profil" className="flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-gutter-sm">
          <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Cari nama, alias, tag…" aria-label="Cari profil" className={inputCls} />
          <select value={threat} onChange={(e) => setThreat(e.target.value as ThreatLevel | "")} aria-label="Filter tingkat ancaman" className={inputCls}>
            <option value="">Semua tingkat ancaman</option>
            {THREAT_LEVELS.map((t) => <option key={t} value={t}>{THREAT_META[t].label}</option>)}
          </select>
          {canWrite && (
            <button type="button" onClick={() => setForm("new")} className="inline-flex items-center justify-center gap-gutter-sm rounded bg-dark-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-dark-on-primary hover:bg-dark-primary-container hover:text-dark-on-primary-container">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">person_add</span> Profil Baru
            </button>
          )}
        </div>
        {list.isPending ? (
          <Skeleton className="h-64" />
        ) : list.isError ? (
          <p role="alert" className="text-body-sm text-dark-error">{list.error.message}</p>
        ) : list.data.length === 0 ? (
          <p className="text-body-sm text-dark-on-surface-variant">Belum ada profil pada front ini.</p>
        ) : (
          <ul className="flex flex-col gap-gutter-xs">
            {list.data.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => setSelected(x.id)} aria-current={x.id === activeId ? "true" : undefined}
                  className={`flex w-full flex-col gap-gutter-xs rounded border px-gutter-md py-gutter-sm text-left transition-colors ${x.id === activeId ? "border-dark-primary bg-dark-surface-container-high" : "border-dark-outline-variant bg-dark-surface-container hover:bg-dark-surface-container-high"}`}>
                  <span className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-lg text-dark-on-surface">{x.fullName}</span>
                    <ThreatLevelBadge level={x.threatLevel} />
                  </span>
                  {x.aliases.length > 0 && <span className="text-body-sm text-dark-on-surface-variant">a.k.a. {x.aliases.join(", ")}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Detail profil" aria-live="polite" className="rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-xl">
        {!activeId ? (
          <p className="text-body-md text-dark-on-surface-variant">Pilih profil untuk melihat dossier.</p>
        ) : detail.isPending ? (
          <Skeleton className="h-96" />
        ) : detail.isError || !p ? (
          <p role="alert" className="text-body-sm text-dark-error">Profil tidak dapat dimuat.</p>
        ) : (
          <div className="flex flex-col gap-gutter-lg">
            <header className="flex flex-wrap items-start justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm">
                <h2 className="font-headline text-headline-lg text-dark-on-surface">{p.fullName}</h2>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <ThreatLevelBadge level={p.threatLevel} />
                  <ClassificationBadge level={p.classification} />
                  {p.tags.map((t) => <span key={t} className="rounded border border-dark-outline-variant px-gutter-sm py-gutter-xs font-mono text-mono-sm text-dark-on-surface-variant">#{t}</span>)}
                </div>
              </div>
              {canWrite && (
                <div className="flex gap-gutter-sm">
                  <button type="button" onClick={() => setForm("edit")} className={btnSecondary}>Ubah</button>
                  <button type="button" disabled={del.isPending} onClick={() => { if (confirm(`Hapus profil ${p.fullName}?`)) del.mutate(p.id); }} className={btnSecondary}>Hapus</button>
                </div>
              )}
            </header>
            {del.isError && <p role="alert" className="text-body-sm text-dark-error">{del.error.message}</p>}

            {p.aliases.length > 0 && <p className="text-body-md text-dark-on-surface-variant">Alias: {p.aliases.join(", ")}</p>}
            <p className="whitespace-pre-wrap text-body-md text-dark-on-surface">{p.bio || "—"}</p>

            <Attachments resourceType="entity_profiles" resourceId={p.id} front={p.front} classification={p.classification} canWrite={canWrite} />

            <div className="grid gap-gutter-lg xl:grid-cols-2">
              <div className="flex flex-col gap-gutter-sm">
                <h3 className="font-label text-label-lg uppercase text-dark-on-surface-variant">Relasi Langsung ({p.connections.length})</h3>
                {p.connections.length > 0 ? <MiniGraph name={p.fullName} connections={p.connections} /> : <p className="text-body-sm text-dark-on-surface-variant">Belum terhubung ke node pada Peta Jaringan.</p>}
                <ul className="flex flex-col gap-gutter-xs">
                  {p.connections.map((c, i) => (
                    <li key={`${c.nodeId}-${i}`} className="text-body-sm text-dark-on-surface-variant">
                      {c.direction === "out" ? "→" : "←"} <span className="text-dark-on-surface">{c.label}</span> · {EDGE_LABEL[c.edgeType]}
                    </li>
                  ))}
                </ul>
                <p className="text-body-sm text-dark-on-surface-variant">Titik pergerakan tercatat: <span className="font-mono tabular-nums text-dark-on-surface">{p.waypointCount}</span></p>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <h3 className="font-label text-label-lg uppercase text-dark-on-surface-variant">Afiliasi</h3>
                <ul className="flex flex-col gap-gutter-xs">
                  {p.affiliations.length === 0 && <li className="text-body-sm text-dark-on-surface-variant">—</li>}
                  {p.affiliations.map((a, i) => <li key={i} className="text-body-sm text-dark-on-surface">{a.name}{a.role && <span className="text-dark-on-surface-variant"> · {a.role}</span>}</li>)}
                </ul>
                <h3 className="mt-gutter-md font-label text-label-lg uppercase text-dark-on-surface-variant">Timeline Aktivitas</h3>
                <ol className="flex flex-col gap-gutter-sm border-l border-dark-outline-variant pl-gutter-md">
                  {p.timeline.length === 0 && <li className="text-body-sm text-dark-on-surface-variant">—</li>}
                  {[...p.timeline].sort((a, b) => b.date.localeCompare(a.date)).map((t, i) => (
                    <li key={i} className="flex flex-col">
                      <time className="font-mono text-mono-sm tabular-nums text-dark-primary">{t.date}</time>
                      <span className="text-body-sm text-dark-on-surface">{t.text}</span>
                    </li>
                  ))}
                </ol>
              </div>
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

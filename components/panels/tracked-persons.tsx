"use client";

/**
 * Mapping Pergerakan per orang (rev 1.3): daftar orang yang dilacak, pemilihan dari Profiling,
 * dan penambahan orang baru langsung dari peta (profil ringkas bertanda "perlu dilengkapi").
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { btnPrimary, btnSecondary, btnTool, Field, FormError, inputCls, SourceTagFields, str } from "@/components/forms/fields";
import { ThreatLevelBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/ui/empty-state";
import { apiPost } from "@/lib/client-api";
import { NEEDS_COMPLETION_TAG, THREAT_LEVELS, type Classification, type Front, type ProfileDto, type ThreatLevel, type WaypointDto } from "@/lib/domain";
import { similarNames } from "@/lib/fuzzy";
import { cn } from "@/lib/utils";

const THREAT_LABEL: Record<ThreatLevel, string> = { low: "Rendah", medium: "Sedang", high: "Tinggi", critical: "Kritis" };

/** Palet warna per orang: kontras tinggi di basemap gelap & satelit, tidak bentrok dengan merah peringatan geofence. */
export const PERSON_COLORS = ["#22d3ee", "#f472b6", "#a3e635", "#fbbf24", "#a78bfa", "#fb923c", "#34d399", "#60a5fa"];

export interface PersonEntry {
  nodeId: string;
  label: string;
  profile: ProfileDto | null;
  color: string;
}

/** Waktu relatif ringkas untuk kolom sempit: "baru saja", "9 jam lalu", "3 hari lalu". */
function relTime(iso: string, now: number) {
  const h = Math.max(0, Math.round((now - Date.parse(iso)) / 3_600_000));
  if (h < 1) return "baru saja";
  return h < 24 ? `${h} jam lalu` : `${Math.round(h / 24)} hari lalu`;
}

export function TrackedPersonsPanel({
  front,
  persons,
  waypoints,
  hidden,
  focus,
  now,
  canWrite,
  onFocus,
  onToggleHidden,
  onUntrack,
  onPick,
  onCreate,
}: {
  front: Front;
  persons: PersonEntry[];
  waypoints: WaypointDto[];
  hidden: Set<string>;
  focus: string | null;
  now: number;
  canWrite: boolean;
  onFocus: (id: string | null) => void;
  onToggleHidden: (id: string) => void;
  onUntrack: (id: string) => void;
  onPick: () => void;
  onCreate: () => void;
}) {
  return (
    <aside aria-label="Orang dilacak" className="surface flex max-h-[calc(100vh-220px)] min-h-[320px] flex-col self-start">
      <header className="flex flex-col gap-gutter-sm border-b border-white/[0.06] p-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-gutter-xs font-display text-[15px] font-semibold text-dark-on-surface">
            <span className="material-symbols-outlined text-[19px] text-dark-primary" aria-hidden="true">person_pin_circle</span>
            Orang Dilacak
          </h2>
          <span className="font-mono text-mono-sm text-dark-on-surface-variant">{persons.length}</span>
        </div>
        <div className="grid grid-cols-2 gap-gutter-xs">
          <button type="button" onClick={onPick} className={cn(btnTool, "justify-center px-gutter-sm text-[12px]")}>
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">badge</span> Dari Profiling
          </button>
          {canWrite && (
            <button type="button" onClick={onCreate} className={cn(btnTool, "justify-center px-gutter-sm text-[12px]")}>
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">person_add</span> Orang Baru
            </button>
          )}
        </div>
      </header>

      {persons.length === 0 ? (
        <EmptyState icon="person_search" title="Belum ada orang dilacak" description="Pilih dari Profiling atau tambah orang baru." className="py-gutter-xl" />
      ) : (
        <ul className="flex flex-col gap-1 overflow-y-auto p-gutter-sm">
          {persons.map((p) => {
            const own = waypoints.filter((w) => w.entityId === p.nodeId);
            const last = own.reduce<WaypointDto | null>((a, w) => (!a || w.timestamp > a.timestamp ? w : a), null);
            const isHidden = hidden.has(p.nodeId);
            const isFocus = focus === p.nodeId;
            const stub = p.profile?.tags.includes(NEEDS_COMPLETION_TAG);
            return (
              <li key={p.nodeId}>
                <div
                  className={cn("group relative flex items-start gap-gutter-sm rounded-xl border px-gutter-sm py-gutter-sm transition-colors", isFocus ? "bg-white/[0.06]" : "border-transparent hover:bg-white/[0.035]", isHidden && "opacity-50")}
                  style={isFocus ? { borderColor: `${p.color}66` } : undefined}
                >
                  <button type="button" onClick={() => onFocus(isFocus ? null : p.nodeId)} aria-pressed={isFocus} className="flex min-w-0 flex-1 items-start gap-gutter-sm text-left">
                    <span className="mt-1 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full" style={{ background: p.color, boxShadow: `0 0 10px ${p.color}aa` }} aria-hidden="true" />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-body-md font-medium text-dark-on-surface">{p.label}</span>
                      <span className="flex flex-wrap items-center gap-1 font-mono text-[10.5px] text-dark-on-surface-variant">
                        <span>{own.length} titik</span>
                        <span aria-hidden="true">·</span>
                        <span title={last ? `Posisi terakhir: ${new Date(last.timestamp).toLocaleString("id-ID")}` : undefined}>{last ? relTime(last.timestamp, now) : "belum ada jalur"}</span>
                      </span>
                      {stub && (
                        <span className="mt-0.5 inline-flex w-fit items-center gap-1 rounded-full border border-amber-300/30 bg-amber-400/10 px-1.5 py-px text-[10.5px] text-amber-200">
                          <span className="material-symbols-outlined text-[12px]" aria-hidden="true">edit_note</span> Profil perlu dilengkapi
                        </span>
                      )}
                    </span>
                  </button>
                  <span className="flex shrink-0 items-center gap-0.5">
                    <button type="button" onClick={() => onToggleHidden(p.nodeId)} aria-pressed={!isHidden} aria-label={`${isHidden ? "Tampilkan" : "Sembunyikan"} jalur ${p.label}`} title={isHidden ? "Tampilkan" : "Sembunyikan"} className="rounded-md p-1 text-dark-on-surface-variant hover:bg-white/10 hover:text-dark-on-surface">
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">{isHidden ? "visibility_off" : "visibility"}</span>
                    </button>
                    {p.profile && (
                      <Link href={`/dashboard/profiling/${front}?id=${p.profile.id}`} aria-label={`Buka profil ${p.label}`} title="Buka profil" className="rounded-md p-1 text-dark-on-surface-variant hover:bg-white/10 hover:text-dark-on-surface">
                        <span className="material-symbols-outlined text-[17px]" aria-hidden="true">badge</span>
                      </Link>
                    )}
                    <button type="button" onClick={() => onUntrack(p.nodeId)} aria-label={`Berhenti melacak ${p.label}`} title="Berhenti melacak" className="rounded-md p-1 text-dark-on-surface-variant hover:bg-red-500/10 hover:text-red-200">
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">close</span>
                    </button>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-auto border-t border-white/[0.06] px-gutter-md py-gutter-sm text-[11px] leading-4 text-dark-on-surface-variant">
        Klik nama untuk fokus. Garis utuh = jalur aktual; putus-putus = rute prediksi.
      </p>
    </aside>
  );
}

/** Dialog pilih orang dari Profiling (multi-pilih). */
export function PickFromProfiling({ candidates, onDone }: { candidates: PersonEntry[]; onDone: (ids: string[]) => void }) {
  const [sel, setSel] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const list = candidates.filter((c) => !needle || c.label.toLowerCase().includes(needle) || c.profile?.aliases.some((a) => a.toLowerCase().includes(needle)));
  return (
    <div className="flex flex-col gap-gutter-md">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau alias…" aria-label="Cari orang" className={inputCls} />
      {list.length === 0 ? (
        <EmptyState icon="person_off" title={candidates.length ? "Tidak ada yang cocok" : "Semua orang di front ini sudah dilacak"} className="py-gutter-lg" />
      ) : (
        <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto">
          {list.map((c) => {
            const on = sel.includes(c.nodeId);
            return (
              <li key={c.nodeId}>
                <label className={cn("flex cursor-pointer items-center gap-gutter-md rounded-xl border px-gutter-md py-gutter-sm transition-colors", on ? "border-cyan-300/30 bg-cyan-400/[0.08]" : "border-white/[0.06] hover:bg-white/[0.04]")}>
                  <input type="checkbox" checked={on} onChange={() => setSel((s) => (on ? s.filter((x) => x !== c.nodeId) : [...s, c.nodeId]))} className="h-4 w-4 accent-cyan-400" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-body-md text-dark-on-surface">{c.label}</span>
                    {c.profile?.aliases.length ? <span className="truncate text-body-sm text-dark-on-surface-variant">alias: {c.profile.aliases.join(", ")}</span> : null}
                  </span>
                  {c.profile && <ThreatLevelBadge level={c.profile.threatLevel} />}
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex justify-end gap-gutter-sm">
        <button type="button" onClick={() => onDone([])} className={btnSecondary}>Batal</button>
        <button type="button" disabled={!sel.length} onClick={() => onDone(sel)} className={btnPrimary}>Lacak {sel.length ? `${sel.length} orang` : ""}</button>
      </div>
    </div>
  );
}

/** Form orang baru dari Mapping Pergerakan, dengan saran nama mirip untuk mencegah duplikat. */
export function QuickPersonForm({ front, clearance, existing, onTrackExisting, onCreated, onCancel }: { front: Front; clearance: Classification; existing: PersonEntry[]; onTrackExisting: (nodeId: string) => void; onCreated: (nodeId: string) => void; onCancel: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [ack, setAck] = useState(false);
  const similar = similarNames(name, existing.map((e) => ({ ...e, fullName: e.label, aliases: e.profile?.aliases ?? [] })), 0.55);
  const m = useMutation({
    mutationFn: (body: unknown) => apiPost<{ nodeId: string; profileId: string }>("/api/movement/persons", body),
    onSuccess: async (r) => {
      await Promise.all([qc.invalidateQueries({ queryKey: ["network", front] }), qc.invalidateQueries({ queryKey: ["profiles", front] })]);
      onCreated(r.nodeId);
    },
    onError: (e: Error) => setErr(e.message),
  });

  return (
    <form
      className="flex flex-col gap-gutter-lg"
      onSubmit={(e) => {
        e.preventDefault();
        if (similar.length && !ack) return setErr("Ada nama yang mirip. Pilih orang yang sudah ada, atau centang konfirmasi bahwa ini orang berbeda.");
        const f = new FormData(e.currentTarget);
        setErr(null);
        m.mutate({
          front,
          fullName: name,
          aliases: (str(f, "aliases") ?? "").split(",").map((a) => a.trim()).filter(Boolean),
          threatLevel: str(f, "threatLevel"),
          source: str(f, "source"),
          classification: str(f, "classification"),
          reliability: str(f, "reliability"),
          infoQuality: str(f, "infoQuality"),
        });
      }}
    >
      <p className="rounded-xl border border-amber-300/20 bg-amber-400/[0.06] p-gutter-md text-body-sm text-amber-100/90">
        Orang baru dibuat sebagai <strong>profil ringkas</strong> bertanda “perlu dilengkapi” dan langsung muncul di Profiling serta Peta Jaringan.
      </p>
      <Field label="Nama lengkap">
        <input name="fullName" required minLength={2} maxLength={160} value={name} onChange={(e) => { setName(e.target.value); setAck(false); }} autoComplete="off" className={inputCls} />
      </Field>
      {similar.length > 0 && (
        <section aria-live="polite" className="flex flex-col gap-gutter-xs rounded-xl border border-white/10 bg-black/25 p-gutter-md">
          <h3 className="flex items-center gap-1 text-body-sm font-medium text-amber-200"><span className="material-symbols-outlined text-[17px]" aria-hidden="true">warning</span>Mungkin orang yang sama:</h3>
          <ul className="flex flex-col gap-1">
            {similar.map(({ item, score }) => (
              <li key={item.nodeId} className="flex items-center justify-between gap-gutter-sm rounded-lg bg-white/[0.03] px-gutter-sm py-1.5">
                <span className="min-w-0 truncate text-body-md text-dark-on-surface">{item.label}{item.profile?.aliases.length ? <span className="text-dark-on-surface-variant"> · {item.profile.aliases.join(", ")}</span> : null}</span>
                <span className="flex shrink-0 items-center gap-gutter-sm">
                  <span className="font-mono text-[11px] text-dark-on-surface-variant">{Math.round(score * 100)}%</span>
                  <button type="button" onClick={() => onTrackExisting(item.nodeId)} className={cn(btnTool, "h-7 px-gutter-sm text-[12px]")}>Lacak orang ini</button>
                </span>
              </li>
            ))}
          </ul>
          <label className="mt-1 flex items-center gap-gutter-sm text-body-sm text-dark-on-surface-variant">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="h-4 w-4 accent-cyan-400" /> Ini orang berbeda — tetap buat baru
          </label>
        </section>
      )}
      <div className="grid gap-gutter-md sm:grid-cols-2">
        <Field label="Alias" hint="Pisahkan dengan koma"><input name="aliases" maxLength={400} className={inputCls} /></Field>
        <Field label="Tingkat ancaman">
          <select name="threatLevel" defaultValue="medium" className={inputCls}>
            {THREAT_LEVELS.map((t: ThreatLevel) => <option key={t} value={t}>{THREAT_LABEL[t]}</option>)}
          </select>
        </Field>
      </div>
      <SourceTagFields clearance={clearance} />
      <FormError message={err} />
      <div className="flex justify-end gap-gutter-sm">
        <button type="button" onClick={onCancel} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}><span className="material-symbols-outlined text-[18px]" aria-hidden="true">person_add</span> Buat & Lacak</button>
      </div>
    </form>
  );
}

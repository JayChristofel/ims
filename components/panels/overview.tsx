"use client";

import Link from "next/link";
import { useState } from "react";
import { KpiCard } from "@/components/charts/charts";
import { TeamClusterBadge } from "@/components/shared/badges";
import { btnSecondary } from "@/components/forms/fields";
import { ClassificationBadge, FrontBadge, SourceBadge } from "@/components/shared/badges";
import { DownloadLink } from "@/components/shared/download-link";
import { Skeleton } from "@/components/shared/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { FRONTS, FRONT_META, PANELS, PANEL_META, SOURCES, SOURCE_COLOR, SOURCE_META, type Front, type FrontStats, type IntelEntryRow } from "@/lib/domain";
import { useFrontCounts, useIntelOverview, useKpi } from "@/lib/queries";
import { pctDelta, totalRow } from "@/lib/metrics";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

const nf = new Intl.NumberFormat("id-ID");
const dtf = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" });

const FRONT_HEX: Record<Front, string> = { politik: "#8b5cf6", bersenjata: "#ef4444", clandestine: "#f59e0b" };
const PANEL_DESC: Record<(typeof PANELS)[number], string> = {
  "network-map": "Power map 3D relasi aktor",
  movement: "Plot waypoint & rute satelit",
  profiling: "Dossier & tingkat ancaman",
  reporting: "Laporan harian & persetujuan",
  "security-incidents": "Peta & grafik aksi gangguan",
};

export function Overview() {
  const front = useUiStore((s) => s.activeFront);
  const sources = useUiStore((s) => s.sources);
  const search = useUiStore((s) => s.search);
  const { data, isPending, isError, refetch, isFetching } = useIntelOverview(front, sources, search);

  return (
    <>
      <PageHeader
        eyebrow={<>Ringkasan Operasi · {FRONT_META[front].label}</>}
        title={<span className="text-gradient">Pusat Komando Intelijen</span>}
        badge={<FrontBadge front={front} />}
        description="Rekapitulasi entri lintas 5 panel dan 6 sumber input sesuai Clearance Level dan Front Access Anda."
        actions={
          <>
            <button type="button" onClick={() => refetch()} className={btnSecondary} disabled={isFetching}>
              <span className={cn("material-symbols-outlined text-[18px]", isFetching && "animate-spin")} aria-hidden="true">refresh</span>
              {isFetching ? "Memperbarui…" : "Perbarui"}
            </button>
            <DownloadLink href={`/api/export/intel?front=${front}`} className={btnSecondary}>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>Ekspor CSV
            </DownloadLink>
          </>
        }
      />

      {isError ? (
        <Panel className="max-w-xl">
          <EmptyState icon="cloud_off" title="Data ringkasan tidak dapat dimuat" action={<button type="button" onClick={() => refetch()} className={btnSecondary}>Coba lagi</button>} />
        </Panel>
      ) : (
        <>
          <StatCards stats={data?.stats} loading={isPending} front={front} />
          <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-3">
            <SourceDistribution stats={data?.stats} loading={isPending} className="xl:col-span-2" />
            <FrontPosture active={front} />
          </div>
          <KpiSection />
          <QuickPanels front={front} />
          <EntriesTable entries={data?.entries} loading={isPending} refreshing={isFetching && !isPending} noSources={sources.length === 0} />
        </>
      )}
    </>
  );
}

/** KPI pelaporan lintas front (rev 1.2): jumlah laporan & jumlah diteruskan, per klaster tim. */
function KpiSection() {
  const [days, setDays] = useState(30);
  const kpi = useKpi({ days });
  const k = kpi.data;
  const cur = k ? totalRow(k.rows) : null, prev = k ? totalRow(k.prev) : null;
  return (
    <Panel
      title="KPI Pelaporan"
      eyebrow={k ? `${k.from} – ${k.to} · WIT · semua front` : "Memuat…"}
      icon="monitoring"
      actions={
        <div role="group" aria-label="Periode KPI" className="flex gap-1 rounded-lg border border-white/10 bg-black/20 p-1">
          {[7, 30, 90].map((d) => (
            <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)} className={cn("rounded-md px-gutter-md py-1 font-label text-label-sm transition-colors", days === d ? "bg-cyan-400/15 text-cyan-100" : "text-dark-on-surface-variant hover:text-dark-on-surface")}>{d} hari</button>
          ))}
        </div>
      }
    >
      {kpi.isError ? <p role="alert" className="text-body-sm text-red-300">{kpi.error.message}</p> : !k || !cur || !prev ? <Skeleton className="h-32" /> : (
        <div className="grid gap-gutter-lg xl:grid-cols-[1fr_1fr_1.3fr]">
          <KpiCard title="Jumlah Laporan" icon="summarize" hex="#22d3ee" value={cur.total} delta={pctDelta(cur.total, prev.total)} spark={k.daily.map((d) => d.total)} />
          <KpiCard title="Laporan Diteruskan" icon="forward_to_inbox" hex="#34d399" value={cur.forwarded} delta={pctDelta(cur.forwarded, prev.forwarded)} spark={k.daily.map((d) => d.forwarded)} note={cur.ratio === null ? undefined : `rasio ${cur.ratio}%`} />
          <table className="data-table self-start">
            <caption className="sr-only">KPI per klaster tim</caption>
            <thead><tr><th>Klaster</th><th className="text-right">Laporan</th><th className="text-right">Diteruskan</th><th className="text-right">Rasio</th></tr></thead>
            <tbody>
              {k.rows.filter((r) => r.teamCluster).map((r) => (
                <tr key={r.teamCluster}>
                  <td><TeamClusterBadge cluster={r.teamCluster} /></td>
                  <td className="text-right font-mono tabular-nums">{r.total}</td>
                  <td className="text-right font-mono tabular-nums text-emerald-300">{r.forwarded}</td>
                  <td className="text-right font-mono tabular-nums text-dark-on-surface-variant">{r.ratio === null ? "—" : `${r.ratio}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function StatCards({ stats, loading, front }: { stats?: FrontStats; loading: boolean; front: Front }) {
  const cards = [
    { title: "Total Entri", icon: "database", value: stats?.entries, note: `+${stats?.entriesLast24h ?? 0} dalam 24 jam`, tone: "from-cyan-400 to-sky-500" },
    { title: "Node Jaringan", icon: "hub", value: stats?.nodes, note: "Entitas pada power map", tone: "from-violet-400 to-fuchsia-500" },
    { title: "Waypoint", icon: "my_location", value: stats?.waypoints, note: "Titik pergerakan tercatat", tone: "from-emerald-400 to-teal-500" },
    { title: "Menunggu Review", icon: "pending_actions", value: stats?.pendingReports, note: "Butuh persetujuan Commander", tone: "from-amber-400 to-orange-500", warn: (stats?.pendingReports ?? 0) > 0 },
  ];
  return (
    <section aria-label="Statistik Ringkasan" className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((c, i) => (
        <article key={c.title} className="surface surface-interactive animate-fade-up group overflow-hidden p-gutter-xl" style={{ animationDelay: `${i * 60}ms` }}>
          <div className={cn("pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br opacity-[0.13] blur-2xl transition-opacity group-hover:opacity-25", c.tone)} aria-hidden="true" />
          <header className="flex items-center justify-between">
            <h2 className="eyebrow">{c.title}</h2>
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br text-[#04060c] shadow-lg", c.tone)} aria-hidden="true">
              <span className="material-symbols-outlined text-[20px]">{c.icon}</span>
            </span>
          </header>
          {loading ? <Skeleton className="mt-gutter-md h-10 w-24" /> : <p className="mt-gutter-sm font-display text-[40px] font-semibold leading-none tabular-nums text-dark-on-surface">{nf.format(c.value ?? 0)}</p>}
          <p className={cn("mt-gutter-md flex items-center gap-gutter-xs text-body-sm", c.warn ? "text-amber-300" : "text-dark-on-surface-variant")}>
            {c.warn && <span className="material-symbols-outlined text-[15px]" aria-hidden="true">priority_high</span>}
            {c.note}
          </p>
          <div className="absolute inset-x-0 bottom-0 h-[2px] opacity-70" style={{ background: `linear-gradient(90deg, transparent, ${FRONT_HEX[front]}, transparent)` }} aria-hidden="true" />
        </article>
      ))}
    </section>
  );
}

function SourceDistribution({ stats, loading, className }: { stats?: FrontStats; loading: boolean; className?: string }) {
  const total = SOURCES.reduce((a, s) => a + (stats?.bySource[s] ?? 0), 0);
  const max = Math.max(1, ...SOURCES.map((s) => stats?.bySource[s] ?? 0));
  return (
    <Panel title="Distribusi 6 Sumber Input" icon="stacked_bar_chart" eyebrow="Front aktif" className={className}
      actions={<span className="font-mono text-mono-sm tabular-nums text-dark-on-surface-variant">{nf.format(total)} entri</span>}>
      <ul className="flex flex-col gap-gutter-md">
        {SOURCES.map((s) => {
          const v = stats?.bySource[s] ?? 0;
          const pct = total ? Math.round((v / total) * 100) : 0;
          return (
            <li key={s} className="grid grid-cols-[minmax(0,180px)_1fr_64px] items-center gap-gutter-md">
              <span className="flex min-w-0 flex-col">
                <span className="flex items-center gap-gutter-sm truncate font-label text-label-lg text-dark-on-surface">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: SOURCE_COLOR[s] }} aria-hidden="true" />
                  {SOURCE_META[s].label}
                </span>
                <span className="pl-4 font-mono text-[10.5px] text-dark-on-surface-variant">{SOURCE_META[s].kind}</span>
              </span>
              <span className="h-2.5 overflow-hidden rounded-full bg-white/[0.05]" role="img" aria-label={`${SOURCE_META[s].label}: ${v} entri (${pct}%)`}>
                {!loading && (
                  <span className="block h-full rounded-full transition-[width] duration-700" style={{ width: `${(v / max) * 100}%`, background: `linear-gradient(90deg, ${SOURCE_COLOR[s]}55, ${SOURCE_COLOR[s]})`, boxShadow: `0 0 12px ${SOURCE_COLOR[s]}66` }} />
                )}
              </span>
              {loading ? <Skeleton className="h-5 w-12" /> : (
                <span className="text-right font-mono text-mono-md tabular-nums text-dark-on-surface">{v}<span className="ml-1 text-[10.5px] text-dark-on-surface-variant">{pct}%</span></span>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function FrontPosture({ active }: { active: Front }) {
  const { data, isPending } = useFrontCounts();
  const total = FRONTS.reduce((a, f) => a + (data?.[f] ?? 0), 0);
  // Donat 3 segmen (SVG) — porsi entri 24 jam per front.
  const R = 52, C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <Panel title="Postur 3 Front" icon="radar" eyebrow="Entri 24 jam">
      <div className="flex items-center gap-gutter-xl">
        <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0 -rotate-90" role="img" aria-label={`Total ${total} entri 24 jam di 3 front`}>
          <circle cx="70" cy="70" r={R} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="14" />
          {!isPending && total > 0 && FRONTS.map((f) => {
            const len = ((data?.[f] ?? 0) / total) * C;
            const el = <circle key={f} cx="70" cy="70" r={R} fill="none" stroke={FRONT_HEX[f]} strokeWidth={f === active ? 16 : 12} strokeDasharray={`${Math.max(len - 3, 0)} ${C}`} strokeDashoffset={-offset} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 6px ${FRONT_HEX[f]})` }} />;
            offset += len;
            return el;
          })}
          <text x="70" y="70" transform="rotate(90 70 70)" textAnchor="middle" dominantBaseline="central" className="fill-dark-on-surface font-display text-[28px] font-semibold">{isPending ? "–" : total}</text>
        </svg>
        <ul className="flex flex-1 flex-col gap-gutter-md">
          {FRONTS.map((f) => (
            <li key={f} className={cn("flex items-center justify-between rounded-lg px-gutter-sm py-1", f === active && "bg-white/[0.04]")}>
              <span className="flex items-center gap-gutter-sm text-body-sm text-dark-on-surface">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: FRONT_HEX[f], boxShadow: `0 0 8px ${FRONT_HEX[f]}` }} aria-hidden="true" />
                {FRONT_META[f].label.replace("Front ", "")}
              </span>
              <span className="font-mono text-mono-md tabular-nums text-dark-on-surface">{data?.[f] ?? 0}</span>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

function QuickPanels({ front }: { front: Front }) {
  return (
    <section aria-label="Akses cepat panel" className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2 xl:grid-cols-5">
      {PANELS.map((p, i) => (
        <Link key={p} href={`/dashboard/${p}/${front}`} className="surface surface-interactive animate-fade-up group flex items-center gap-gutter-md p-gutter-lg" style={{ animationDelay: `${120 + i * 50}ms` }}>
          <span className="icon-tile h-11 w-11 shrink-0" aria-hidden="true"><span className="material-symbols-outlined text-[22px]">{PANEL_META[p].icon}</span></span>
          <span className="flex min-w-0 flex-col">
            <span className="font-mono text-[10px] tracking-[0.16em] text-dark-outline">PANEL 0{i + 1}</span>
            <span className="truncate font-display text-[15px] font-semibold text-dark-on-surface">{PANEL_META[p].short}</span>
            <span className="truncate text-body-sm text-dark-on-surface-variant">{PANEL_DESC[p]}</span>
          </span>
          <span className="material-symbols-outlined ml-auto text-[20px] text-dark-outline transition-transform group-hover:translate-x-1 group-hover:text-dark-primary" aria-hidden="true">arrow_forward</span>
        </Link>
      ))}
    </section>
  );
}

function EntriesTable({ entries, loading, refreshing, noSources }: { entries?: IntelEntryRow[]; loading: boolean; refreshing: boolean; noSources: boolean }) {
  return (
    <Panel title="Entri Intelijen Terbaru" icon="list_alt" eyebrow="Filter aktif" bodyClassName="p-0"
      actions={<span aria-live="polite" className="font-mono text-mono-sm tabular-nums text-dark-on-surface-variant">{refreshing ? "Memperbarui…" : loading ? "Memuat…" : `${entries?.length ?? 0} entri`}</span>}>
      <div className="overflow-x-auto">
        <table className="data-table min-w-[880px]">
          <caption className="sr-only">Entri intelijen terbaru sesuai filter aktif</caption>
          <thead>
            <tr>{["ID", "Judul", "Panel", "Sumber", "Rating", "Klasifikasi", "Waktu (WIB)"].map((h) => <th key={h} scope="col">{h}</th>)}</tr>
          </thead>
          <tbody>
            {loading && [0, 1, 2, 3].map((i) => <tr key={i}><td colSpan={7}><Skeleton className="h-5 w-full" /></td></tr>)}
            {!loading && entries?.length === 0 && (
              <tr><td colSpan={7}><EmptyState icon={noSources ? "filter_alt_off" : "search_off"} title={noSources ? "Tidak ada sumber dipilih" : "Tidak ada entri yang cocok"} description={noSources ? "Pilih minimal satu sumber input pada sidebar." : "Ubah kata kunci pencarian atau filter sumber."} /></td></tr>
            )}
            {entries?.map((e) => (
              <tr key={e.id}>
                <td className="font-mono !text-[11.5px] tabular-nums !text-dark-primary" title={e.id}>{e.id.slice(0, 8).toUpperCase()}</td>
                <td className="max-w-[380px]"><span className="line-clamp-1">{e.title}</span></td>
                <td className="whitespace-nowrap !text-dark-on-surface-variant">{PANEL_META[panelKey(e.panel)].short}</td>
                <td><SourceBadge source={e.source} /></td>
                <td><span className="rounded-md bg-white/[0.05] px-1.5 py-0.5 font-mono text-[11.5px] tabular-nums">{e.reliability ?? "–"}{e.info_quality ?? "–"}</span></td>
                <td><ClassificationBadge level={e.classification} /></td>
                <td className="whitespace-nowrap font-mono !text-[11.5px] tabular-nums !text-dark-on-surface-variant">{dtf.format(new Date(e.created_at))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function panelKey(p: IntelEntryRow["panel"]) {
  return p === "network_map" ? "network-map" : p;
}

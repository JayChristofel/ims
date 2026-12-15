"use client";

import { ClassificationBadge, FrontBadge } from "@/components/shared/badges";
import { Skeleton } from "@/components/shared/skeleton";
import { PANEL_META, SOURCES, SOURCE_META, type FrontStats, type IntelEntryRow } from "@/lib/domain";
import { useIntelOverview } from "@/lib/queries";
import { useUiStore } from "@/stores/ui-store";

const nf = new Intl.NumberFormat("id-ID");
const dtf = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

export function Overview() {
  const front = useUiStore((s) => s.activeFront);
  const sources = useUiStore((s) => s.sources);
  const search = useUiStore((s) => s.search);
  const { data, isPending, isError, refetch, isFetching } = useIntelOverview(front, sources, search);

  return (
    <>
      <div className="flex flex-col gap-gutter-xs">
        <div className="flex items-center gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-dark-on-surface">Ringkasan Operasi Intelijen</h1>
          <FrontBadge front={front} />
        </div>
        <p className="text-body-sm text-dark-on-surface-variant">
          Rekapitulasi entri lintas 4 panel dan 6 sumber input sesuai Clearance Level dan Front Access Anda.
        </p>
      </div>

      {isError ? (
        <div role="alert" className="flex max-w-xl flex-col gap-gutter-md rounded-md border border-dark-error-container bg-dark-surface-container p-gutter-xl">
          <p className="text-body-md text-dark-on-surface">Data ringkasan tidak dapat dimuat.</p>
          <button type="button" onClick={() => refetch()} className="w-fit rounded bg-dark-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-dark-on-primary hover:bg-dark-primary-container hover:text-dark-on-primary-container">
            Coba lagi
          </button>
        </div>
      ) : (
        <>
          <StatCards stats={data?.stats} loading={isPending} />
          <SourceDistribution stats={data?.stats} loading={isPending} />
          <EntriesTable entries={data?.entries} loading={isPending} refreshing={isFetching && !isPending} noSources={sources.length === 0} />
        </>
      )}
    </>
  );
}

function StatCards({ stats, loading }: { stats?: FrontStats; loading: boolean }) {
  const cards = [
    { title: "Total Entri Front Aktif", icon: "database", value: stats?.entries, note: `+${stats?.entriesLast24h ?? 0} entri dalam 24 jam terakhir` },
    { title: "Node Peta Jaringan", icon: "hub", value: stats?.nodes, note: "Entitas pada graf front aktif" },
    { title: "Waypoint Pergerakan", icon: "location_on", value: stats?.waypoints, note: "Titik pergerakan tercatat" },
    { title: "Laporan Menunggu Review", icon: "pending_actions", value: stats?.pendingReports, note: "Menunggu persetujuan Commander", warn: true },
  ];
  return (
    <section aria-label="Statistik Ringkasan" className="grid grid-cols-1 items-stretch gap-gutter-lg sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => (
        <article key={c.title} className="flex h-full flex-col gap-gutter-sm rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-lg">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-md text-dark-on-surface-variant">{c.title}</h2>
            <span className={`material-symbols-outlined ${c.warn ? "text-front-clandestine" : "text-dark-primary"}`} aria-hidden="true">{c.icon}</span>
          </header>
          {loading ? <Skeleton className="h-8 w-20" /> : <p className="font-headline text-headline-lg tabular-nums text-dark-on-surface">{nf.format(c.value ?? 0)}</p>}
          <p className="text-body-sm text-dark-on-surface-variant">{c.note}</p>
        </article>
      ))}
    </section>
  );
}

function SourceDistribution({ stats, loading }: { stats?: FrontStats; loading: boolean }) {
  return (
    <section className="flex flex-col gap-gutter-md rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-lg">
      <header className="flex items-center justify-between border-b border-dark-outline-variant pb-gutter-sm">
        <h2 className="font-title text-title-md text-dark-on-surface">Distribusi 6 Sumber Input</h2>
        <span className="font-mono text-mono-sm text-dark-on-surface-variant">FRONT AKTIF</span>
      </header>
      <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-3">
        {SOURCES.map((s) => (
          <div key={s} className="flex items-center justify-between rounded border border-dark-outline-variant bg-dark-surface-container-low p-gutter-md">
            <div className="flex flex-col">
              <span className="font-label text-label-lg text-dark-on-surface">{SOURCE_META[s].label}</span>
              <span className="font-mono text-mono-sm text-dark-on-surface-variant">{SOURCE_META[s].kind}</span>
            </div>
            {loading ? <Skeleton className="h-6 w-10" /> : <span className="font-headline text-headline-md tabular-nums text-dark-primary">{nf.format(stats?.bySource[s] ?? 0)}</span>}
          </div>
        ))}
      </div>
    </section>
  );
}

function EntriesTable({ entries, loading, refreshing, noSources }: { entries?: IntelEntryRow[]; loading: boolean; refreshing: boolean; noSources: boolean }) {
  return (
    <section className="flex flex-col gap-gutter-md rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-dark-outline-variant pb-gutter-sm">
        <h2 className="font-title text-title-md text-dark-on-surface">Entri Intelijen Terbaru (Filter Aktif)</h2>
        <span aria-live="polite" className="font-mono text-mono-sm tabular-nums text-dark-on-surface-variant">
          {refreshing ? "Memperbarui…" : loading ? "Memuat…" : `Menampilkan ${entries?.length ?? 0} entri`}
        </span>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-dark-outline-variant font-mono text-mono-sm text-dark-on-surface-variant">
              {["ID ENTRI", "JUDUL", "PANEL", "SUMBER INPUT", "RATING", "KLASIFIKASI", "WAKTU (WIB)"].map((h) => (
                <th key={h} scope="col" className="px-gutter-md py-gutter-sm font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-dark-outline-variant text-body-sm">
            {loading &&
              [0, 1, 2].map((i) => (
                <tr key={i}>
                  <td colSpan={7} className="px-gutter-md py-gutter-sm"><Skeleton className="h-5 w-full" /></td>
                </tr>
              ))}
            {!loading && entries?.length === 0 && (
              <tr>
                <td colSpan={7} className="px-gutter-md py-section text-center text-body-sm text-dark-on-surface-variant">
                  {noSources ? "Pilih minimal satu sumber input pada sidebar." : "Belum ada entri yang cocok dengan filter aktif."}
                </td>
              </tr>
            )}
            {entries?.map((e) => (
              <tr key={e.id} className="transition-colors hover:bg-dark-surface-container-high">
                <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums text-dark-primary" title={e.id}>{e.id.slice(0, 8).toUpperCase()}</td>
                <td className="px-gutter-md py-gutter-sm text-dark-on-surface">{e.title}</td>
                <td className="px-gutter-md py-gutter-sm text-dark-on-surface-variant">{PANEL_META[panelKey(e.panel)].short}</td>
                <td className="px-gutter-md py-gutter-sm text-dark-on-surface-variant">{SOURCE_META[e.source].label}</td>
                <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums text-dark-on-surface">{e.reliability ?? "–"}{e.info_quality ?? "–"}</td>
                <td className="px-gutter-md py-gutter-sm"><ClassificationBadge level={e.classification} /></td>
                <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums text-dark-on-surface-variant">{dtf.format(new Date(e.created_at))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function panelKey(p: IntelEntryRow["panel"]) {
  return p === "network_map" ? "network-map" : p;
}

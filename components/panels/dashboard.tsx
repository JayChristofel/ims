"use client";

/**
 * Dashboard (halaman "/") — gambaran sekilas front aktif, disusun per TEMA, bukan per modul:
 *   Situasi keamanan → Indikator utama → Sasaran prioritas → Aktivitas & isu → Pelaporan & tindak lanjut.
 * Setiap tema menggabungkan data dari beberapa modul (Peta Jaringan, Mapping Pergerakan, Anteseden/Profiling,
 * Pelaporan Harian, Aksi Gangguan Keamanan, Bangsit). Angka dihitung dengan query & helper yang sama dengan
 * halaman modulnya sehingga selalu konsisten, dan filter sumber input di sidebar ikut berlaku.
 */
import { useZoneLabel } from "@/lib/time";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { ChartFrame, DonutChart, KpiCard, Legend, monthLabel, ProportionBar, RankedBars, StackedBars, TrendChart, useChartTooltip, type Series } from "@/components/charts/charts";
import { btnSecondary } from "@/components/forms/fields";
import { PERSON_COLORS } from "@/components/panels/tracked-persons";
import { FrontBadge, REPORT_STATUS_HEX, ThreatLevelBadge } from "@/components/shared/badges";
import { DownloadLink } from "@/components/shared/download-link";
import { ProfileAvatar, THREAT_HEX } from "@/components/shared/profile-avatar";
import { Skeleton } from "@/components/shared/skeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { MetricTile } from "@/components/ui/metric-tile";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  CLASSIFICATIONS,
  CLASSIFICATION_META,
  FRONT_META,
  LAPHAR_SUBSTANCES,
  METHOD_META,
  REPORT_STATUSES,
  REPORT_STATUS_META,
  SOURCES,
  SOURCE_COLOR,
  SOURCE_META,
  SUBSTANCE_META,
  THREAT_LEVELS,
  THREAT_META,
  VICTIM_META,
  type Classification,
  type Front,
  type LapharItemDto,
  type ProfileDto,
  type ReportDto,
  type SecurityIncidentDto,
  type Source,
  type WaypointDto,
} from "@/lib/domain";
import { analyzeGraph, filterGraphBySources, NODE_STYLE } from "@/lib/graph";
import { addDays, byRegency, dailySeries, incidentsBetween, kpiRows, monthlyIncidents, monthRange, opsDate, pctDelta, substanceCounts, sumVictims, totalRow, victimTotals, withPrevious } from "@/lib/metrics";
import { useBangsitList, useIncidents, useLaphar, useNetwork, useProfiles, useReports, useWaypoints } from "@/lib/queries";
import { cn, relTime } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

const nf = new Intl.NumberFormat("id-ID");
const DAY = 86_400_000;
const dayShort = (ymd: string) => new Date(`${ymd}T00:00:00`).toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
const dateLong = (ymd: string) => new Date(`${ymd}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
const shiftMonth = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
const CLASS_HEX: Record<Classification, string> = { biasa: "#94a3b8", terbatas: "#38bdf8", rahasia: "#fbbf24", sangat_rahasia: "#f87171" };

/** Tautan kecil di header panel. */
function OpenLink({ href, label = "Detail" }: { href: string; label?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-gutter-sm py-1 font-label text-label-sm text-dark-primary transition-colors hover:bg-cyan-400/10">
      {label}<Icon name="arrow_forward" className="text-[16px]" />
    </Link>
  );
}

function ErrorLine({ message }: { message: string }) {
  return <p role="alert" className="text-body-sm text-red-300">{message}</p>;
}

/** Judul tema di antara baris panel. */
function ThemeHeading({ id, title, description }: { id: string; title: string; description: string }) {
  return (
    <div className="-mb-gutter-sm flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-gutter-md">
      <h2 id={id} className="font-display text-[15px] font-semibold tracking-wide text-dark-on-surface">{title}</h2>
      <p className="text-body-sm text-dark-on-surface-variant">{description}</p>
    </div>
  );
}

export function Dashboard() {
  const front = useUiStore((s) => s.activeFront);
  const sources = useUiStore((s) => s.sources);
  const qc = useQueryClient();
  const [now] = useState(() => Date.now());
  const today = opsDate(new Date(now));

  const net = useNetwork(front);
  const wps = useWaypoints(front);
  const profiles = useProfiles(front, "", "");
  const reports = useReports(front);
  const laphar = useLaphar(front);
  const incidents = useIncidents(front);
  const bangsit = useBangsitList();
  const fetching = [net, wps, profiles, reports, laphar, incidents, bangsit].some((q) => q.isFetching);

  /* Data dasar — filter sumber sama dengan halaman modulnya. */
  const { nodes, edges } = filterGraphBySources(net.data, sources);
  const graph = analyzeGraph(nodes, edges);
  const waypoints = (wps.data ?? []).filter((w) => sources.includes(w.source));
  const profileList = profiles.data ?? [];
  const reportList = reports.data ?? [];
  const lapharList = laphar.data ?? [];
  const incList = (incidents.data ?? []).filter((i) => sources.includes(i.source));
  const bangsitList = [...(bangsit.data ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  /* Indikator utama. */
  const cur30 = incidentsBetween(incList, addDays(today, -29), today);
  const prev30 = incidentsBetween(incList, addDays(today, -59), addDays(today, -30));
  const vCur = victimTotals(cur30);
  const victims30 = sumVictims(vCur), victimsPrev30 = sumVictims(victimTotals(prev30));
  const topRegency = byRegency(cur30)[0];
  const weeks = Array.from({ length: 8 }, (_, i) => ({ from: addDays(today, -7 * (8 - i) + 1), to: addDays(today, -7 * (7 - i)) }));
  const critical = profileList.filter((p) => p.threatLevel === "critical").length;
  const high = profileList.filter((p) => p.threatLevel === "high").length;
  const tracked = new Set(waypoints.map((w) => w.entityId).filter(Boolean));
  const recent = (days: number, offset = 0) => waypoints.filter((w) => { const t = Date.parse(w.timestamp); return t > now - (days + offset) * DAY && t <= now - offset * DAY; });
  const moved7 = new Set(recent(7).map((w) => w.entityId).filter(Boolean)).size;
  const wp7 = recent(7).length, wpPrev7 = recent(7, 7).length;
  const days14 = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const newNodes30 = nodes.filter((n) => opsDate(n.createdAt) >= addDays(today, -29)).length;
  const kpi30 = withPrevious(addDays(today, -29), today);
  const kpiCur = totalRow(kpiRows(lapharList, kpi30.from, kpi30.to)), kpiPrev = totalRow(kpiRows(lapharList, kpi30.prevFrom, kpi30.prevTo));
  const fwdSeries = dailySeries(lapharList, addDays(today, -13), today);
  const actions = actionItems({ front, reports: reportList, laphar: lapharList, bangsit: bangsitList, profiles: profileList, waypoints, incidents: incList, today, now });
  const actionTotal = actions.reduce((a, x) => a + x.count, 0);

  const refresh = () => {
    for (const key of [["network", front], ["waypoints", front], ["profiles", front], ["reports", front], ["laphar", front], ["incidents", front], ["bangsit"]]) {
      void qc.invalidateQueries({ queryKey: key });
    }
  };

  return (
    <>
      <PageHeader
        eyebrow={<>Dashboard · {FRONT_META[front].label}</>}
        title={<span className="text-gradient">Pusat Komando Intelijen</span>}
        badge={<FrontBadge front={front} />}
        description="Gambaran sekilas front aktif: situasi keamanan, sasaran prioritas, aktivitas lapangan, dan tindak lanjut pelaporan. Disaring sesuai Clearance Level, Front Access, dan filter sumber input Anda."
        actions={
          <>
            <Button onClick={refresh} disabled={fetching} icon="refresh" iconClassName={cn("text-[18px]", fetching && "animate-spin")}>
              {fetching ? "Memperbarui…" : "Perbarui"}
            </Button>
            <DownloadLink href={`/api/export/intel?front=${front}`} className={btnSecondary}>
              <Icon name="download" className="text-[18px]" />Ekspor CSV
            </DownloadLink>
          </>
        }
      />

      <section aria-labelledby="dash-keamanan" className="flex flex-col gap-gutter-md">
        <ThemeHeading id="dash-keamanan" title="Situasi Keamanan" description="Aksi gangguan, korban, dan wilayah rawan." />
        <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-3">
          <IncidentTrend front={front} q={incidents} list={incList} today={today} cur30={cur30} className="xl:col-span-2" />
          <HotspotPanel front={front} loading={incidents.isPending} error={incidents.isError ? incidents.error.message : null} cur30={cur30} prev30={prev30} />
        </div>
      </section>

      <section aria-labelledby="dash-indikator" className="flex flex-col gap-gutter-md">
        <ThemeHeading id="dash-indikator" title="Indikator Utama" description="Perubahan dibandingkan periode yang sama sebelumnya." />
        <div className="grid grid-cols-2 gap-gutter-sm sm:gap-gutter-md lg:grid-cols-4">
          <MetricTile label="Aksi gangguan · 30 hari" icon="crisis_alert" hex="#ef4444" href={`/dashboard/security-incidents/${front}`}
            loading={incidents.isPending} error={incidents.isError} value={cur30.length} delta={pctDelta(cur30.length, prev30.length)} goodWhenUp={false}
            spark={weeks.map((w) => incidentsBetween(incList, w.from, w.to).length)} sparkLabels={weeks.map((w) => `${dayShort(w.from)} – ${dayShort(w.to)}`)}
            warn={cur30.length > prev30.length} hint={topRegency ? `Terbanyak di ${topRegency.regency}` : "Tidak ada aksi tercatat"} />
          <MetricTile label="Korban · 30 hari" icon="personal_injury" hex="#fb923c" href={`/dashboard/security-incidents/${front}`}
            loading={incidents.isPending} error={incidents.isError} value={victims30} delta={pctDelta(victims30, victimsPrev30)} goodWhenUp={false}
            hint={(["security", "migrant", "oap"] as const).map((k) => `${VICTIM_META[k].short} ${vCur[k]}`).join(" · ")} />
          <MetricTile label="Sasaran kritis" icon="gpp_maybe" hex="#f43f5e" href={`/dashboard/profiling/${front}`}
            loading={profiles.isPending} error={profiles.isError} value={critical} warn={critical > 0}
            hint={`${high} ancaman tinggi · ${profileList.length} profil`} />
          <MetricTile label="Sasaran bergerak · 7 hari" icon="directions_run" hex="#34d399" href={`/dashboard/movement/${front}`}
            loading={wps.isPending} error={wps.isError} value={moved7} suffix={`/ ${tracked.size}`}
            delta={pctDelta(wp7, wpPrev7)} deltaLabel="titik vs 7 hari lalu"
            spark={days14.map((d) => waypoints.filter((w) => opsDate(w.timestamp) === d).length)} sparkLabels={days14.map(dayShort)}
            hint={`${nf.format(wp7)} titik pergerakan`} />
          <MetricTile label="Aktor baru · 30 hari" icon="person_add" hex="#a78bfa" href={`/dashboard/network-map/${front}`}
            loading={net.isPending} error={net.isError} value={newNodes30}
            hint={`${nf.format(nodes.length)} node · ${graph.groups.length} klaster · densitas ${Math.round(graph.density * 100)}%`} />
          <MetricTile label="Laporan diteruskan · 30 hari" icon="forward_to_inbox" hex="#22d3ee" href={`/dashboard/reporting/${front}`}
            loading={laphar.isPending} error={laphar.isError} value={kpiCur.ratio === null ? null : nf.format(kpiCur.ratio)} suffix="%"
            delta={kpiCur.ratio === null || kpiPrev.ratio === null ? null : Math.round((kpiCur.ratio - kpiPrev.ratio) * 10) / 10} deltaUnit=" poin"
            spark={fwdSeries.map((d) => d.forwarded)} sparkLabels={fwdSeries.map((d) => dayShort(d.date))}
            hint={`${nf.format(kpiCur.forwarded)} dari ${nf.format(kpiCur.total)} butir laporan harian`} />
          <MetricTile label="Dokumen laporan · bulan ini" icon="summarize" hex="#fbbf24" href={`/dashboard/reporting/${front}`}
            loading={reports.isPending} error={reports.isError} value={reportList.filter((r) => r.reportDate.slice(0, 7) === today.slice(0, 7)).length}
            hint={`${reportList.filter((r) => r.status === "distributed").length} terdistribusi · ${bangsitList.length} Bangsit`} />
          <MetricTile label="Perlu tindakan" icon="pending_actions" hex="#f59e0b"
            loading={reports.isPending || laphar.isPending || bangsit.isPending} value={actionTotal} warn={actionTotal > 0}
            hint={actions.filter((a) => a.count > 0).slice(0, 2).map((a) => `${a.count} ${a.short}`).join(" · ") || "Semua beres"} />
        </div>
      </section>

      <section aria-labelledby="dash-sasaran" className="flex flex-col gap-gutter-md">
        <ThemeHeading id="dash-sasaran" title="Sasaran Prioritas" description="Profil, pengaruh di jaringan, dan jejak pergerakan dalam satu tampilan." />
        <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-3">
          <Watchlist front={front} loading={profiles.isPending || net.isPending || wps.isPending} error={profiles.isError ? profiles.error.message : null}
            profiles={profileList} graph={graph} nodes={nodes} waypoints={waypoints} now={now} className="xl:col-span-2" />
          <ThreatPosture q={profiles} />
        </div>
      </section>

      <section aria-labelledby="dash-aktivitas" className="flex flex-col gap-gutter-md">
        <ThemeHeading id="dash-aktivitas" title="Aktivitas & Isu" description="Apa yang bergerak dan apa yang paling banyak dilaporkan." />
        <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2 xl:grid-cols-3">
          <MovementPanel front={front} q={wps} waypoints={waypoints} personOrder={(net.data?.nodes ?? []).filter((n) => n.nodeType === "person").map((n) => n.id)} today={today} />
          <IssuePanel front={front} q={laphar} items={lapharList} today={today} />
          <SourceMix
            className="lg:col-span-2 xl:col-span-1"
            counts={countSources([...nodes.map((n) => n.source), ...waypoints.map((w) => w.source), ...incList.map((i) => i.source), ...lapharList.filter((i) => sources.includes(i.source)).map((i) => i.source)])}
            loading={net.isPending || wps.isPending || incidents.isPending || laphar.isPending}
          />
        </div>
      </section>

      <section aria-labelledby="dash-tindak" className="flex flex-col gap-gutter-md">
        <ThemeHeading id="dash-tindak" title="Pelaporan & Tindak Lanjut" description="Kinerja pelaporan, antrean tindakan, dan aktivitas terbaru." />
        <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2 xl:grid-cols-3">
          <ReportingPanel q={laphar} reports={reports} items={lapharList} today={today} />
          <ActionQueue items={actions} loading={reports.isPending || laphar.isPending || bangsit.isPending || profiles.isPending} />
          <ActivityFeed
            className="lg:col-span-2 xl:col-span-1"
            now={now}
            loading={net.isPending || wps.isPending || reports.isPending || incidents.isPending}
            items={[
              ...waypoints.map((w) => ({ at: w.timestamp, icon: "my_location", hex: "#34d399", kind: "Pergerakan", title: w.entityLabel ?? "Entitas", sub: w.description, href: `/dashboard/movement/${front}${w.entityId ? `?person=${w.entityId}` : ""}` })),
              ...incList.map((i) => ({ at: i.occurredAt, icon: "crisis_alert", hex: "#ef4444", kind: "Aksi gangguan", title: `${METHOD_META[i.method].label} · ${i.regency}`, sub: `${sumVictims({ security: i.victimsSecurity, migrant: i.victimsMigrant, oap: i.victimsOap })} korban`, href: `/dashboard/security-incidents/${front}` })),
              ...lapharList.map((i) => ({ at: i.createdAt, icon: SUBSTANCE_META[i.substancePrimary].icon, hex: SUBSTANCE_META[i.substancePrimary].hex, kind: "Laporan harian", title: SUBSTANCE_META[i.substancePrimary].label, sub: i.summary, href: `/dashboard/reporting/${front}` })),
              ...reportList.map((r) => ({ at: r.updatedAt, icon: REPORT_STATUS_META[r.status].icon, hex: REPORT_STATUS_HEX[r.status], kind: "Dokumen laporan", title: `${dateLong(r.reportDate)} · ${REPORT_STATUS_META[r.status].label}`, sub: r.summary, href: `/dashboard/reporting/${front}` })),
              ...profileList.map((p) => ({ at: p.updatedAt, icon: "folder_shared", hex: THREAT_HEX[p.threatLevel], kind: "Profil", title: p.fullName, sub: `Ancaman ${THREAT_META[p.threatLevel].label.toLowerCase()}`, href: `/dashboard/profiling/${front}?id=${p.id}` })),
              ...nodes.map((n) => ({ at: n.createdAt, icon: "hub", hex: NODE_STYLE[n.nodeType].color, kind: "Jaringan", title: `Node baru: ${n.label}`, sub: NODE_STYLE[n.nodeType].label, href: `/dashboard/network-map/${front}` })),
              ...bangsitList.map((b) => ({ at: b.updatedAt, icon: "dashboard_customize", hex: "#22d3ee", kind: "Bangsit", title: b.title, sub: `${REPORT_STATUS_META[b.status].label} · v${b.version}`, href: "/dashboard/bangsit" })),
            ]}
          />
        </div>
      </section>
    </>
  );
}

function countSources(list: Source[]): Record<Source, number> {
  const out = Object.fromEntries(SOURCES.map((s) => [s, 0])) as Record<Source, number>;
  for (const s of list) out[s]++;
  return out;
}

/* ───────── Antrean tindakan (lintas modul) ───────── */

interface ActionItem { key: string; label: string; short: string; count: number; icon: string; hex: string; href: string; hint: string }

function actionItems({ front, reports, laphar, bangsit, profiles, waypoints, incidents, today, now }: {
  front: Front; reports: ReportDto[]; laphar: LapharItemDto[]; bangsit: { status: ReportDto["status"] }[]; profiles: ProfileDto[];
  waypoints: WaypointDto[]; incidents: SecurityIncidentDto[]; today: string; now: number;
}): ActionItem[] {
  const seen7 = new Set(waypoints.filter((w) => Date.parse(w.timestamp) > now - 7 * DAY).map((w) => w.entityId));
  const lost = profiles.filter((p) => (p.threatLevel === "critical" || p.threatLevel === "high") && p.nodeId && !seen7.has(p.nodeId));
  return [
    { key: "review", label: "Laporan menunggu review Commander", short: "menunggu review", count: reports.filter((r) => r.status === "review").length, icon: "rate_review", hex: "#fbbf24", href: `/dashboard/reporting/${front}`, hint: "Dokumen laporan harian berstatus Review" },
    { key: "forward", label: "Butir laporan harian belum diteruskan", short: "belum diteruskan", count: laphar.filter((i) => i.status === "submitted").length, icon: "outbox", hex: "#22d3ee", href: `/dashboard/reporting/${front}`, hint: "Sudah terkirim, belum diteruskan ke pimpinan" },
    { key: "lost", label: "Sasaran prioritas tanpa jejak 7 hari", short: "sasaran tanpa jejak", count: lost.length, icon: "location_disabled", hex: "#f43f5e", href: `/dashboard/movement/${front}`, hint: lost.slice(0, 2).map((p) => p.fullName).join(", ") || "Ancaman tinggi/kritis tanpa titik pergerakan baru" },
    { key: "incident", label: "Aksi gangguan 7 hari terakhir", short: "aksi baru", count: incidentsBetween(incidents, addDays(today, -6), today).length, icon: "crisis_alert", hex: "#ef4444", href: `/dashboard/security-incidents/${front}`, hint: "Perlu dianalisis & dikaitkan ke jaringan" },
    { key: "draft", label: "Draft laporan belum diajukan", short: "draft", count: reports.filter((r) => r.status === "draft").length + laphar.filter((i) => i.status === "draft").length, icon: "edit_note", hex: "#94a3b8", href: `/dashboard/reporting/${front}`, hint: "Dokumen & butir laporan harian berstatus Draft" },
    { key: "bangsit", label: "Bangsit belum final", short: "Bangsit belum final", count: bangsit.filter((b) => b.status === "draft" || b.status === "review").length, icon: "dashboard_customize", hex: "#38bdf8", href: "/dashboard/bangsit", hint: "Draft atau menunggu review" },
  ];
}

function ActionQueue({ items, loading }: { items: ActionItem[]; loading: boolean }) {
  return (
    <Panel title="Perlu Tindakan" icon="pending_actions" eyebrow="Antrean lintas modul">
      {loading ? <Skeleton className="h-56" /> : (
        <ul className="flex flex-col gap-1">
          {items.map((a) => (
            <li key={a.key}>
              <Link href={a.href} className={cn("flex items-center gap-gutter-sm rounded-xl px-gutter-sm py-2 transition-colors hover:bg-white/[0.04]", a.count === 0 && "opacity-55")}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border" style={{ borderColor: `${a.hex}50`, background: `${a.hex}14`, color: a.hex }} aria-hidden="true">
                  <Icon name={a.count === 0 ? "check" : a.icon} className="text-[16px]" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-sm text-dark-on-surface">{a.label}</span>
                  <span className="truncate text-[11.5px] text-dark-on-surface-variant">{a.count === 0 ? "Tidak ada" : a.hint}</span>
                </span>
                <span className="shrink-0 font-display text-[18px] font-semibold tabular-nums" style={{ color: a.count ? a.hex : undefined }}>{a.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ───────── Situasi keamanan ───────── */

function IncidentTrend({ front, q, list, today, cur30, className }: { front: Front; q: ReturnType<typeof useIncidents>; list: SecurityIncidentDto[]; today: string; cur30: SecurityIncidentDto[]; className?: string }) {
  const toMonth = today.slice(0, 7);
  const months = monthRange(shiftMonth(toMonth, -11), toMonth);
  const cur = monthlyIncidents(list, months);
  const prev = monthlyIncidents(list, months.map((m) => shiftMonth(m, -12)));
  const series: Series[] = [
    { key: "cur", label: "12 bulan terakhir", hex: "#ef4444", values: cur.map((m) => m.count) },
    { key: "prev", label: "Tahun sebelumnya", hex: "#94a3b8", values: prev.map((m) => m.count), dashed: true },
  ];
  const v = victimTotals(cur30);
  const methodCount = new Map<SecurityIncidentDto["method"], number>();
  for (const i of cur30) methodCount.set(i.method, (methodCount.get(i.method) ?? 0) + 1);
  const topMethod = [...methodCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const zone = useZoneLabel();
  return (
    <Panel title="Tren Aksi Gangguan" icon="crisis_alert" eyebrow={`Per bulan (${zone})`} className={className} actions={<OpenLink href={`/dashboard/security-incidents/${front}`} />}>
      {q.isError ? <ErrorLine message={q.error.message} /> : q.isPending ? <Skeleton className="h-56" /> : (
        <div className="flex flex-col gap-gutter-md">
          <Legend items={series.map((s) => ({ label: s.label, hex: s.hex, dashed: s.dashed }))} />
          <TrendChart labels={months.map((m) => monthLabel(m))} series={series} height={200} ariaLabel={`Tren aksi gangguan keamanan 12 bulan: ${cur.map((m) => `${monthLabel(m.month)} ${m.count}`).join(", ")}`} />
          <dl className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-4">
            {[
              { l: "Modus utama", v: topMethod ? METHOD_META[topMethod].label : "—", hex: topMethod ? METHOD_META[topMethod].hex : undefined, small: true },
              ...(["security", "migrant", "oap"] as const).map((k) => ({ l: `Korban ${VICTIM_META[k].short}`, v: nf.format(v[k]), hex: VICTIM_META[k].hex, small: false })),
            ].map((s) => (
              <div key={s.l} className="min-w-0 rounded-xl border border-white/[0.07] bg-black/20 px-gutter-md py-gutter-sm">
                <dt className="flex items-center gap-1.5 truncate font-mono text-[10px] uppercase tracking-[0.12em] text-dark-on-surface-variant">
                  {s.hex && <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: s.hex }} aria-hidden="true" />}{s.l}
                </dt>
                <dd className={cn("truncate font-display font-semibold tabular-nums text-dark-on-surface", s.small ? "pt-1 text-[14px]" : "text-[20px]")}>{s.v}</dd>
              </div>
            ))}
          </dl>
          <p className="text-[11.5px] text-dark-on-surface-variant">Modus & korban dihitung dari 30 hari terakhir.</p>
        </div>
      )}
    </Panel>
  );
}

function HotspotPanel({ front, loading, error, cur30, prev30 }: { front: Front; loading: boolean; error: string | null; cur30: SecurityIncidentDto[]; prev30: SecurityIncidentDto[] }) {
  const rows = byRegency(cur30).slice(0, 6);
  const before = new Map(byRegency(prev30).map((r) => [r.regency, r.count]));
  return (
    <Panel title="Wilayah Rawan" icon="pin_drop" eyebrow="30 hari terakhir" actions={<OpenLink href={`/dashboard/security-incidents/${front}`} label="Peta" />}>
      {error ? <ErrorLine message={error} /> : loading ? <Skeleton className="h-56" /> : rows.length === 0 ? <EmptyState icon="verified_user" title="Tidak ada aksi gangguan" description="Dalam 30 hari terakhir." /> : (
        <RankedBars
          valueLabel="Aksi"
          ariaLabel={`Kabupaten dengan aksi gangguan terbanyak 30 hari terakhir: ${rows.map((r) => `${r.regency} ${r.count}`).join(", ")}`}
          items={rows.map((r) => ({ label: r.regency, value: r.count, sub: `${r.victims} korban`, detail: `${r.victims} korban · 30 hari sebelumnya ${before.get(r.regency) ?? 0} aksi` }))}
        />
      )}
    </Panel>
  );
}

/* ───────── Sasaran prioritas ───────── */

function Watchlist({ front, loading, error, profiles, graph, nodes, waypoints, now, className }: {
  front: Front; loading: boolean; error: string | null; profiles: ProfileDto[]; graph: ReturnType<typeof analyzeGraph>;
  nodes: ReturnType<typeof filterGraphBySources>["nodes"]; waypoints: WaypointDto[]; now: number; className?: string;
}) {
  const tt = useChartTooltip();
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const rows = profiles.map((p) => {
    const mine = p.nodeId ? waypoints.filter((w) => w.entityId === p.nodeId) : [];
    const last = mine.reduce<string | null>((a, w) => (!a || w.timestamp > a ? w.timestamp : a), null);
    return {
      p,
      node: p.nodeId ? nodeById.get(p.nodeId) : undefined,
      score: p.nodeId && nodeById.has(p.nodeId) ? Math.round((graph.power.get(p.nodeId) ?? 0) * 100) : null,
      rank: p.nodeId ? graph.rank.get(p.nodeId) ?? null : null,
      degree: p.nodeId ? graph.degree.get(p.nodeId) ?? 0 : 0,
      moves7: mine.filter((w) => Date.parse(w.timestamp) > now - 7 * DAY).length,
      last,
    };
  }).sort((a, b) => THREAT_META[b.p.threatLevel].rank - THREAT_META[a.p.threatLevel].rank || (b.score ?? -1) - (a.score ?? -1)).slice(0, 6);

  return (
    <Panel title="Daftar Pantau" icon="visibility" eyebrow="Ancaman · pengaruh · pergerakan" className={className} actions={<OpenLink href={`/dashboard/profiling/${front}`} label="Semua profil" />}>
      {error ? <ErrorLine message={error} /> : loading ? <Skeleton className="h-64" /> : rows.length === 0 ? <EmptyState icon="folder_off" title="Belum ada profil" /> : (
        <ChartFrame tt={tt}>
          <div role="table" aria-label="Daftar pantau sasaran prioritas" className="flex flex-col">
            <div role="row" className="hidden grid-cols-[minmax(0,1fr)_76px_120px_72px_88px] gap-gutter-md border-b border-white/[0.06] px-gutter-sm pb-gutter-sm font-mono text-[10px] uppercase tracking-[0.12em] text-dark-on-surface-variant sm:grid">
              <span role="columnheader">Sasaran</span>
              <span role="columnheader">Ancaman</span>
              <span role="columnheader">Pengaruh</span>
              <span role="columnheader" className="text-right">Gerak 7 hr</span>
              <span role="columnheader" className="text-right">Terakhir</span>
            </div>
            {rows.map((r) => (
              <Link key={r.p.id} role="row" href={`/dashboard/profiling/${front}?id=${r.p.id}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-gutter-md gap-y-1 rounded-xl px-gutter-sm py-2 transition-colors hover:bg-white/[0.04] sm:grid-cols-[minmax(0,1fr)_76px_120px_72px_88px]">
                <span role="cell" className="flex min-w-0 items-center gap-gutter-sm">
                  <ProfileAvatar name={r.p.fullName} photo={r.p.photoUrl} level={r.p.threatLevel} size={34} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-body-md text-dark-on-surface">{r.p.fullName}</span>
                    <span className="truncate text-[11.5px] text-dark-on-surface-variant">{r.node ? NODE_STYLE[r.node.nodeType].label : "Belum di jaringan"}{r.p.aliases.length ? ` · alias ${r.p.aliases[0]}` : ""}</span>
                  </span>
                </span>
                <span role="cell"><ThreatLevelBadge level={r.p.threatLevel} /></span>
                <span role="cell" className="col-span-2 flex min-w-0 items-center gap-gutter-sm sm:col-span-1"
                  {...tt.bind({ title: r.p.fullName, rows: [
                    { label: "Skor pengaruh", value: r.score === null ? "—" : `${r.score}/100`, hex: "#22d3ee", strong: true },
                    { label: "Peringkat", value: r.rank ? `#${r.rank} dari ${graph.ranked.length}` : "—" },
                    { label: "Koneksi langsung", value: nf.format(r.degree) },
                  ], note: r.node ? undefined : "Profil belum ditautkan ke node Peta Jaringan" }, r.p.id)}>
                  <span className="h-1.5 min-w-10 flex-1 overflow-hidden rounded-full bg-white/[0.06]" aria-hidden="true">
                    <span className="block h-full rounded-full bg-gradient-to-r from-cyan-500/60 to-cyan-300" style={{ width: `${r.score ?? 0}%` }} />
                  </span>
                  <span className="w-6 text-right font-mono text-[11px] tabular-nums text-dark-on-surface">{r.score ?? "—"}</span>
                  <span className="shrink-0 font-mono text-[11px] text-dark-on-surface-variant sm:hidden">· {r.moves7} titik · {r.last ? relTime(r.last, now) : "tanpa jejak"}</span>
                </span>
                <span role="cell" className="hidden text-right font-mono text-[12px] tabular-nums text-dark-on-surface sm:block">{r.moves7}</span>
                <span role="cell" className={cn("hidden text-right font-mono text-[11px] sm:block", r.last ? "text-dark-on-surface-variant" : "text-amber-300/80")}>
                  {r.last ? <time dateTime={r.last} title={new Date(r.last).toLocaleString("id-ID")}>{relTime(r.last, now)}</time> : "tanpa jejak"}
                </span>
              </Link>
            ))}
          </div>
        </ChartFrame>
      )}
    </Panel>
  );
}

function ThreatPosture({ q }: { q: ReturnType<typeof useProfiles> }) {
  const list = q.data ?? [];
  const count = (t: (typeof THREAT_LEVELS)[number]) => list.filter((p) => p.threatLevel === t).length;
  const byClass = (c: Classification) => list.filter((p) => p.classification === c).length;
  return (
    <Panel title="Postur Ancaman" icon="shield" eyebrow={`${list.length} profil`}>
      {q.isError ? <ErrorLine message={q.error.message} /> : q.isPending ? <Skeleton className="h-56" /> : list.length === 0 ? <EmptyState icon="folder_off" title="Belum ada profil" /> : (
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex items-center gap-gutter-lg">
            <DonutChart
              size={128}
              centerLabel="profil"
              ariaLabel={`Profil per tingkat ancaman: ${THREAT_LEVELS.map((t) => `${THREAT_META[t].label} ${count(t)}`).join(", ")}`}
              segments={[...THREAT_LEVELS].reverse().map((t) => ({ key: t, label: `Ancaman ${THREAT_META[t].label}`, value: count(t), hex: THREAT_HEX[t] }))}
            />
            <ul className="flex flex-1 flex-col gap-gutter-xs">
              {[...THREAT_LEVELS].reverse().map((t) => (
                <li key={t} className="flex items-center justify-between gap-gutter-sm text-body-sm">
                  <span className="flex items-center gap-gutter-sm text-dark-on-surface-variant">
                    <span className="h-2 w-2 rounded-full" style={{ background: THREAT_HEX[t] }} aria-hidden="true" />{THREAT_META[t].label}
                  </span>
                  <span className="font-mono tabular-nums text-dark-on-surface">{count(t)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-gutter-sm border-t border-white/[0.06] pt-gutter-md">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-dark-on-surface-variant">Klasifikasi dossier</span>
            <ProportionBar
              unit=" profil"
              ariaLabel={`Profil per klasifikasi: ${CLASSIFICATIONS.map((c) => `${CLASSIFICATION_META[c].label} ${byClass(c)}`).join(", ")}`}
              segments={CLASSIFICATIONS.map((c) => ({ key: c, label: CLASSIFICATION_META[c].label, value: byClass(c), hex: CLASS_HEX[c] }))}
            />
            <ul className="grid grid-cols-2 gap-x-gutter-md gap-y-0.5">
              {CLASSIFICATIONS.map((c) => (
                <li key={c} className="flex items-center justify-between gap-gutter-xs text-[11.5px] text-dark-on-surface-variant">
                  <span className="flex min-w-0 items-center gap-1.5 truncate"><span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: CLASS_HEX[c] }} aria-hidden="true" />{CLASSIFICATION_META[c].label}</span>
                  <span className="font-mono tabular-nums text-dark-on-surface">{byClass(c)}</span>
                </li>
              ))}
            </ul>
            <p className="text-[11.5px] text-dark-on-surface-variant">{list.filter((p) => p.photoUrl).length} dari {list.length} profil sudah berfoto.</p>
          </div>
        </div>
      )}
    </Panel>
  );
}

/* ───────── Aktivitas & isu ───────── */

function MovementPanel({ front, q, waypoints, personOrder, today }: { front: Front; q: ReturnType<typeof useWaypoints>; waypoints: WaypointDto[]; personOrder: string[]; today: string }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  // Warna orang sama dengan Mapping Pergerakan (urutan node person di Peta Jaringan).
  const ids = [...new Set(waypoints.map((w) => w.entityId).filter((x): x is string => !!x))].sort((a, b) => personOrder.indexOf(a) - personOrder.indexOf(b));
  const color = (id: string) => PERSON_COLORS[Math.max(0, personOrder.indexOf(id)) % PERSON_COLORS.length];
  const stacks: Series[] = ids.map((id) => ({
    key: id,
    label: waypoints.find((w) => w.entityId === id)?.entityLabel ?? "Entitas",
    hex: color(id),
    values: days.map((d) => waypoints.filter((w) => w.entityId === id && opsDate(w.timestamp) === d).length),
  }));
  return (
    <Panel title="Pergerakan Sasaran" icon="satellite_alt" eyebrow="7 hari · per orang" actions={<OpenLink href={`/dashboard/movement/${front}`} label="Peta" />}>
      {q.isError ? <ErrorLine message={q.error.message} /> : q.isPending ? <Skeleton className="h-56" /> : waypoints.length === 0 ? <EmptyState icon="route" title="Belum ada titik pergerakan" /> : (
        <div className="flex flex-col gap-gutter-md">
          <Legend items={stacks.map((s) => ({ label: s.label, hex: s.hex }))} />
          <StackedBars labels={days.map((d) => dayShort(d))} stacks={stacks} width={340} height={190} ariaLabel={`Jumlah titik pergerakan per hari, 7 hari terakhir, untuk ${stacks.length} orang`} />
        </div>
      )}
    </Panel>
  );
}

function IssuePanel({ front, q, items, today }: { front: Front; q: ReturnType<typeof useLaphar>; items: LapharItemDto[]; today: string }) {
  const p = withPrevious(addDays(today, -29), today);
  const inP = (from: string, to: string) => items.filter((i) => i.status !== "draft" && i.reportDate >= from && i.reportDate <= to);
  const cur = substanceCounts(inP(p.from, p.to), false), prev = substanceCounts(inP(p.prevFrom, p.prevTo), false);
  const rows = LAPHAR_SUBSTANCES.map((s) => ({ s, v: cur[s] })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v).slice(0, 6);
  return (
    <Panel title="Isu Dominan" icon="topic" eyebrow="Substansi laporan harian · 30 hari" actions={<OpenLink href={`/dashboard/reporting/${front}`} />}>
      {q.isError ? <ErrorLine message={q.error.message} /> : q.isPending ? <Skeleton className="h-56" /> : rows.length === 0 ? <EmptyState icon="topic" title="Belum ada laporan harian" description="Dalam 30 hari terakhir." /> : (
        <RankedBars
          tone="intel"
          valueLabel="Butir laporan"
          ariaLabel={`Substansi laporan harian terbanyak 30 hari terakhir: ${rows.map((r) => `${SUBSTANCE_META[r.s].short} ${r.v}`).join(", ")}`}
          items={rows.map((r) => {
            const d = pctDelta(r.v, prev[r.s]);
            return { label: SUBSTANCE_META[r.s].short, value: r.v, sub: d === null ? "baru" : `${d > 0 ? "+" : ""}${nf.format(d)}%`, detail: `${SUBSTANCE_META[r.s].label} · 30 hari sebelumnya ${prev[r.s]} butir` };
          })}
        />
      )}
    </Panel>
  );
}

function SourceMix({ counts, loading, className }: { counts: Record<Source, number>; loading: boolean; className?: string }) {
  const tt = useChartTooltip();
  const active = useUiStore((s) => s.sources);
  const total = SOURCES.reduce((a, s) => a + counts[s], 0);
  const max = Math.max(1, ...SOURCES.map((s) => counts[s]));
  return (
    <Panel title="Sumber Input" icon="stacked_bar_chart" eyebrow="Node · waypoint · aksi · laporan" className={className}
      actions={<span className="font-mono text-mono-sm tabular-nums text-dark-on-surface-variant">{nf.format(total)} data</span>}>
      <ChartFrame tt={tt}>
        <ul className="flex flex-col gap-gutter-md">
          {SOURCES.map((s) => {
            const v = counts[s];
            const pct = total ? Math.round((v / total) * 100) : 0;
            const on = active.includes(s);
            return (
              <li key={s} className={cn("grid grid-cols-[minmax(0,140px)_1fr_56px] items-center gap-gutter-md", !on && "opacity-45")}
                {...tt.bind({ title: SOURCE_META[s].label, rows: [{ label: "Data", value: nf.format(v), hex: SOURCE_COLOR[s], strong: true }, { label: "Porsi", value: `${pct}%` }], note: on ? SOURCE_META[s].kind : "Dinonaktifkan di filter sidebar" }, s)}>
                <span className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-gutter-sm truncate font-label text-label-lg text-dark-on-surface">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: SOURCE_COLOR[s] }} aria-hidden="true" />
                    {SOURCE_META[s].label}
                  </span>
                  <span className="truncate pl-4 font-mono text-[10.5px] text-dark-on-surface-variant">{SOURCE_META[s].kind}</span>
                </span>
                <span className="h-2.5 overflow-hidden rounded-full bg-white/[0.05]" role="img" aria-label={`${SOURCE_META[s].label}: ${v} data (${pct}%)`}>
                  {!loading && <span className="block h-full rounded-full transition-[width] duration-700" style={{ width: `${(v / max) * 100}%`, background: `linear-gradient(90deg, ${SOURCE_COLOR[s]}55, ${SOURCE_COLOR[s]})` }} />}
                </span>
                {loading ? <Skeleton className="h-5 w-12" /> : <span className="text-right font-mono text-mono-md tabular-nums text-dark-on-surface">{v}<span className="ml-1 text-[10.5px] text-dark-on-surface-variant">{pct}%</span></span>}
              </li>
            );
          })}
        </ul>
      </ChartFrame>
      <p className="mt-gutter-lg text-body-sm text-dark-on-surface-variant">Sumber yang dimatikan di sidebar tampil redup dan tidak dihitung di panel lain.</p>
    </Panel>
  );
}

/* ───────── Pelaporan & tindak lanjut ───────── */

export const KPI_PERIODS = [7, 30, 90].map((d) => ({ value: d, label: `${d} hari` }));

function ReportingPanel({ q, reports, items, today }: { q: ReturnType<typeof useLaphar>; reports: ReturnType<typeof useReports>; items: LapharItemDto[]; today: string }) {
  const [days, setDays] = useState(30);
  const p = withPrevious(addDays(today, -(days - 1)), today);
  const cur = totalRow(kpiRows(items, p.from, p.to)), prev = totalRow(kpiRows(items, p.prevFrom, p.prevTo));
  const series = dailySeries(items, p.from, p.to);
  const docs = (reports.data ?? []).filter((r) => r.reportDate >= p.from && r.reportDate <= p.to);
  const byStatus = (s: ReportDto["status"]) => docs.filter((r) => r.status === s).length;
  const zone = useZoneLabel();
  return (
    <Panel title="Kinerja Pelaporan" icon="monitoring" eyebrow={`${dayShort(p.from)} – ${dayShort(p.to)} · ${zone}`}
      actions={<SegmentedControl label="Periode" value={days} onChange={setDays} options={KPI_PERIODS} />}>
      {q.isError ? <ErrorLine message={q.error.message} /> : q.isPending ? <Skeleton className="h-56" /> : (
        <div className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
            <KpiCard title="Butir laporan" icon="summarize" hex="#22d3ee" value={cur.total} delta={pctDelta(cur.total, prev.total)} spark={series.map((d) => d.total)} sparkLabels={series.map((d) => dayShort(d.date))} />
            <KpiCard title="Diteruskan" icon="forward_to_inbox" hex="#34d399" value={cur.forwarded} delta={pctDelta(cur.forwarded, prev.forwarded)} spark={series.map((d) => d.forwarded)} sparkLabels={series.map((d) => dayShort(d.date))} note={cur.ratio === null ? undefined : `rasio ${cur.ratio}%`} />
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-dark-on-surface-variant">Status dokumen laporan harian · {docs.length}</span>
            {reports.isPending ? <Skeleton className="h-3" /> : (
              <ProportionBar
                unit=" dokumen"
                ariaLabel={`Dokumen laporan per status: ${REPORT_STATUSES.map((s) => `${REPORT_STATUS_META[s].label} ${byStatus(s)}`).join(", ")}`}
                segments={REPORT_STATUSES.map((s) => ({ key: s, label: REPORT_STATUS_META[s].label, value: byStatus(s), hex: REPORT_STATUS_HEX[s] }))}
              />
            )}
            <ul className="grid grid-cols-2 gap-x-gutter-md gap-y-0.5">
              {REPORT_STATUSES.map((s) => (
                <li key={s} className="flex items-center justify-between gap-gutter-xs text-[11.5px] text-dark-on-surface-variant">
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: REPORT_STATUS_HEX[s] }} aria-hidden="true" />{REPORT_STATUS_META[s].label}</span>
                  <span className="font-mono tabular-nums text-dark-on-surface">{byStatus(s)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Panel>
  );
}

interface FeedItem { at: string; icon: string; hex: string; kind: string; title: string; sub?: string | null; href: string }

function ActivityFeed({ items, loading, now, className }: { items: FeedItem[]; loading: boolean; now: number; className?: string }) {
  const list = items.filter((i) => Date.parse(i.at) <= now).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  return (
    <Panel title="Aktivitas Terbaru" icon="history" eyebrow="Semua sumber" className={className}>
      {loading ? <Skeleton className="h-56" /> : list.length === 0 ? <EmptyState icon="history" title="Belum ada aktivitas" /> : (
        <ol className="relative flex flex-col gap-1 before:absolute before:bottom-3 before:left-[15px] before:top-3 before:w-px before:bg-white/[0.07]">
          {list.map((i, n) => (
            <li key={`${i.kind}-${i.at}-${n}`}>
              <Link href={i.href} className="relative flex items-start gap-gutter-sm rounded-lg py-1 pr-gutter-xs transition-colors hover:bg-white/[0.04]">
                <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-[#070b16]" style={{ borderColor: `${i.hex}55`, color: i.hex }} aria-hidden="true">
                  <Icon name={i.icon} className="text-[16px]" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-sm text-dark-on-surface">{i.title}</span>
                  <span className="truncate text-[11.5px] text-dark-on-surface-variant">{i.kind}{i.sub ? ` · ${i.sub}` : ""}</span>
                </span>
                <time className="shrink-0 pt-0.5 font-mono text-[10.5px] text-dark-on-surface-variant" dateTime={i.at} title={new Date(i.at).toLocaleString("id-ID")}>{relTime(i.at, now)}</time>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

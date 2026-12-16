"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { ClassificationBadge, SubstanceChip, ThreatLevelBadge } from "@/components/shared/badges";
import { TargetPicker } from "@/components/targets/target-picker";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { TableScroll } from "@/components/ui/table-scroll";
import { FRONT_META, LAPHAR_SUBSTANCES } from "@/lib/domain";
import { powerScores } from "@/lib/graph";
import { addDays, opsDate, substanceCounts } from "@/lib/metrics";
import { useIncidents, useLaphar, useNetwork, useProfiles, useWaypoints } from "@/lib/queries";
import { filterIncidents, filterLaphar, filterWaypoints, TARGET_TYPE_LABEL, toScope } from "@/lib/targets";
import { useTargetStore } from "@/stores/target-store";
import { useUiStore } from "@/stores/ui-store";

const MAX = 4;
const dateTime = (iso: string) => new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

/** Perbandingan berdampingan 2–4 sasaran dari pilihan "Sasaran Prioritas". */
export function CompareBoard() {
  const front = useUiStore((s) => s.activeFront);
  const picked = useTargetStore((s) => s.selected[front]);
  const [today] = useState(() => opsDate(new Date()));
  const network = useNetwork(front, { all: true });
  const profiles = useProfiles(front, "", "", { all: true });
  const waypoints = useWaypoints(front, { all: true });
  const laphar = useLaphar(front, { all: true });
  const incidents = useIncidents(front, { all: true });

  const shown = picked.slice(0, MAX);
  const scores = useMemo(() => (network.data ? powerScores(network.data.nodes.map((n) => n.id), network.data.edges) : new Map<string, number>()), [network.data]);

  const columns = shown.map((t) => {
    const scope = toScope([t]);
    const since = addDays(today, -29);
    const reports = filterLaphar(laphar.data ?? [], scope).filter((i) => i.status !== "draft");
    const recent = reports.filter((i) => i.reportDate >= since);
    const acts = filterIncidents(incidents.data ?? [], scope);
    const track = filterWaypoints(waypoints.data ?? [], scope).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    const profile = profiles.data?.find((p) => p.nodeId !== null && p.nodeId === t.nodeId);
    const links = (network.data?.edges ?? []).flatMap((e) => (e.sourceNode === t.nodeId ? [e.targetNode] : e.targetNode === t.nodeId ? [e.sourceNode] : []));
    const counts = substanceCounts(recent);
    return {
      t, profile, track, recent, total: reports.length, acts,
      victims: acts.reduce((n, i) => n + i.victimsSecurity + i.victimsMigrant + i.victimsOap, 0),
      connected: links.map((id) => network.data?.nodes.find((n) => n.id === id)?.label).filter(Boolean) as string[],
      score: t.nodeId ? (scores.get(t.nodeId) ?? 0) : null,
      substances: LAPHAR_SUBSTANCES.filter((s) => counts[s] > 0).sort((a, b) => counts[b] - counts[a]).slice(0, 3).map((s) => ({ s, n: counts[s] })),
    };
  });
  type Column = (typeof columns)[number];

  /** Angka dengan bilah relatif terhadap nilai tertinggi, agar selisih terbaca sekilas. */
  const bar = (value: number, pick: (c: Column) => number, label: ReactNode = value) => {
    const max = Math.max(1, ...columns.map(pick));
    return (
      <div className="flex flex-col gap-1">
        <span className="font-mono text-body-md tabular-nums text-dark-on-surface">{label}</span>
        <span className="h-1.5 w-full rounded-full bg-white/[0.06]" aria-hidden="true"><span className="block h-full rounded-full bg-cyan-400" style={{ width: `${(value / max) * 100}%` }} /></span>
      </div>
    );
  };
  const rows: [string, (c: Column) => ReactNode][] = [
    ["Jenis", (c) => TARGET_TYPE_LABEL[c.t.type]],
    ["Tingkat ancaman", (c) => (c.profile ? <ThreatLevelBadge level={c.profile.threatLevel} /> : "—")],
    ["Klasifikasi profil", (c) => (c.profile ? <ClassificationBadge level={c.profile.classification} /> : "—")],
    ["Alias", (c) => c.profile?.aliases.join(", ") || "—"],
    ["Skor pengaruh", (c) => (c.score === null ? "—" : bar(c.score, (x) => x.score ?? 0, c.score.toFixed(2)))],
    ["Relasi langsung", (c) => bar(c.connected.length, (x) => x.connected.length)],
    ["Terhubung dengan", (c) => c.connected.join(", ") || "—"],
    ["Titik pergerakan", (c) => bar(c.track.length, (x) => x.track.length)],
    ["Terakhir terpantau", (c) => (c.track[0] ? <>{dateTime(c.track[0].timestamp)}<span className="block text-body-sm text-dark-on-surface-variant">{c.track[0].entityLabel}</span></> : "—")],
    ["Butir laporan · 30 hari", (c) => bar(c.recent.length, (x) => x.recent.length)],
    ["Butir laporan · seluruhnya", (c) => bar(c.total, (x) => x.total)],
    ["Substansi teratas · 30 hari", (c) => (c.substances.length ? <span className="flex flex-col items-start gap-1">{c.substances.map(({ s, n }) => <span key={s} className="flex items-center gap-1"><SubstanceChip substance={s} />{n}</span>)}</span> : "—")],
    ["Aksi gangguan", (c) => bar(c.acts.length, (x) => x.acts.length)],
    ["Korban", (c) => bar(c.victims, (x) => x.victims)],
    ["Aksi terakhir", (c) => (c.acts[0] ? <>{dateTime(c.acts[0].occurredAt)}<span className="block text-body-sm text-dark-on-surface-variant">{c.acts[0].locationName}</span></> : "—")],
  ];

  return (
    <div className="grid gap-gutter-lg lg:grid-cols-[260px_minmax(0,1fr)]">
      <div className="surface self-start p-gutter-sm">
        <TargetPicker front={front} listClassName="max-h-72 lg:max-h-[60vh]" />
      </div>
      {shown.length < 2 ? (
        <EmptyState icon="compare_arrows" title="Pilih minimal 2 sasaran" description={`Centang 2–${MAX} orang atau organisasi pada ${FRONT_META[front].label} untuk dibandingkan.`} />
      ) : (
        <div className="surface flex min-w-0 flex-col gap-gutter-sm p-gutter-md">
          {picked.length > MAX && <p role="status" className="text-body-sm text-amber-200">Yang ditampilkan {MAX} sasaran pertama dari {picked.length} pilihan.</p>}
          <TableScroll label="Perbandingan sasaran" minWidth={180 + shown.length * 190} tableClassName="table-fixed">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 w-[140px] bg-[#0b111d] sm:w-[180px]"><span className="sr-only">Aspek</span></th>
                {columns.map((c) => (
                  <th key={c.t.key} scope="col" className="align-bottom normal-case">
                    <span className="flex flex-col items-start gap-gutter-xs">
                      {c.profile?.photoUrl
                        ? <img src={c.profile.photoUrl} alt="" className="h-14 w-14 rounded-full border border-white/15 object-cover" /> // eslint-disable-line @next/next/no-img-element -- foto data URL
                        : <span className="icon-tile h-14 w-14 rounded-full" aria-hidden="true"><Icon name={c.t.type === "person" ? "person" : "corporate_fare"} className="text-[24px]" /></span>}
                      <span className="font-display text-[15px] font-semibold tracking-normal text-dark-on-surface">{c.t.label}</span>
                      {c.profile && <Link href={`/dashboard/profiling/${front}`} className="font-label text-label-sm text-dark-primary hover:underline">Buka profiling</Link>}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, cell]) => (
                <tr key={label} className="align-top">
                  <th scope="row" className="sticky left-0 z-10 bg-[#0b111d] text-left text-body-sm font-normal text-dark-on-surface-variant">{label}</th>
                  {columns.map((c) => <td key={c.t.key} className="break-words text-body-sm">{cell(c)}</td>)}
                </tr>
              ))}
            </tbody>
          </TableScroll>
          <p className="text-body-sm text-dark-on-surface-variant">Organisasi dihitung bersama anggota yang terhubung di Peta Jaringan. Butir laporan dan aksi gangguan dicocokkan dari nama.</p>
        </div>
      )}
    </div>
  );
}

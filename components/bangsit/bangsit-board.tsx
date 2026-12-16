"use client";

/**
 * Bangsit — Bangun Situasi (rev 1.2, dokumen §2.3 & §5.4).
 * Disusun otomatis dari data panel (KPI, Aksi Gangguan Keamanan, klaster substansi laporan harian, aktor, pergerakan)
 * dalam format slide bernomor, ditambah narasi analis (Alarm Intelijen, Kesimpulan, Insight), alur persetujuan,
 * dan cetak/PDF bertanda air.
 */
import { zoneLabel } from "@/lib/time";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { DeltaPill, KpiCard, Legend, monthLabel, RankedBars, StackedBars, TrendChart } from "@/components/charts/charts";
import { btnPrimary, btnSecondary, btnTool, FormError, inputCls } from "@/components/forms/fields";
import { FrontBadge, TeamClusterBadge } from "@/components/shared/badges";
import { Skeleton } from "@/components/shared/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { bangsitSheets } from "@/lib/bangsit-xlsx";
import { apiPost } from "@/lib/client-api";
import { downloadBlob } from "@/lib/mock-api";
import { buildXlsx, XLSX_MIME } from "@/lib/xlsx";
import { useTargetStore } from "@/stores/target-store";
import { toast } from "@/stores/toast-store";
import {
  FRONTS,
  FRONT_META,
  REPORT_STATUSES,
  REPORT_STATUS_META,
  SUBSTANCE_META,
  TEAM_CLUSTERS,
  TEAM_CLUSTER_META,
  VICTIM_META,
  type BangsitSnapshotDto,
  type Front,
  type ReportStatus,
  type TeamCluster,
} from "@/lib/domain";
import { addDays, opsDate, pctDelta, totalRow } from "@/lib/metrics";
import { useBangsitList, useBangsitSnapshot } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";
import { TableScroll } from "@/components/ui/table-scroll";

const dLong = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const dShort = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
const NODE_ICON = { person: "person", organization: "corporate_fare", location: "location_on", event: "event", asset: "inventory_2" } as const;

interface Narrative { alarm: string; kesimpulan: string; insight: string }

/** Draf narasi otomatis dari angka snapshot — titik awal bagi analis, bukan kesimpulan final. */
function autoDraft(s: BangsitSnapshotDto): Narrative {
  const inc = s.incidents;
  const d = pctDelta(inc.total, inc.prevTotal);
  const topReg = inc.byRegency[0];
  const soft = inc.victims.migrant + inc.victims.oap, softPrev = inc.prevVictims.migrant + inc.prevVictims.oap;
  const topSub = [...s.substances].sort((a, b) => b.count - a.count)[0];
  const k = totalRow(s.kpi.rows), kp = totalRow(s.kpi.prev);
  const lines: string[] = [];
  lines.push(`Terjadi ${inc.total} aksi gangguan keamanan pada periode ini${d === null ? "" : ` (${d >= 0 ? "naik" : "turun"} ${Math.abs(d)}% dibanding periode sebelumnya)`}${topReg ? `, terkonsentrasi di Kab. ${topReg.regency} (${topReg.count} aksi)` : ""}.`);
  if (soft > softPrev) lines.push(`Korban sipil (pendatang + OAP) meningkat dari ${softPrev} menjadi ${soft} jiwa — indikasi pergeseran sasaran ke soft target.`);
  if (inc.peakDay && inc.peakDay.count >= 3) lines.push(`Lonjakan ${inc.peakDay.count} aksi pada ${dLong(inc.peakDay.date)}.`);
  return {
    alarm: lines.join(" "),
    kesimpulan: `Situasi keamanan ${d !== null && d > 10 ? "memburuk" : d !== null && d < -10 ? "membaik" : "relatif stabil"} dibanding periode sebelumnya. Laporan masuk ${k.total} butir dengan ${k.forwarded} diteruskan (${k.ratio ?? 0}%${kp.ratio !== null ? `; periode lalu ${kp.ratio}%` : ""}).`,
    insight: [
      topSub && topSub.count ? `Substansi laporan terbanyak: ${SUBSTANCE_META[topSub.substance].label} (${topSub.count} butir).` : "",
      topReg ? `Prioritaskan penggalangan & pengamanan di Kab. ${topReg.regency}.` : "",
      s.topEntities[0] ? `Aktor paling berpengaruh di jaringan: ${s.topEntities[0].label}.` : "",
    ].filter(Boolean).join("\n"),
  };
}

function Slide({ n, total, title, icon, children, className }: { n: number; total: number; title: string; icon: string; children: ReactNode; className?: string }) {
  return (
    <section aria-label={`${n}. ${title}`} className={cn("print-slide surface hud relative flex min-w-0 flex-col gap-gutter-lg overflow-hidden p-gutter-lg sm:p-gutter-xl", className)}>
      <header className="flex items-center justify-between gap-gutter-md border-b border-white/[0.06] pb-gutter-md">
        <h2 className="flex items-center gap-gutter-sm font-display text-[17px] font-semibold leading-tight text-dark-on-surface sm:text-[20px]">
          <span className="icon-tile h-9 w-9 shrink-0" aria-hidden="true"><Icon name={icon} className="text-[20px]" /></span>
          {title}
        </h2>
        <span className="shrink-0 font-mono text-mono-sm tabular-nums text-dark-on-surface-variant">{n} / {total}</span>
      </header>
      {children}
    </section>
  );
}

function NarrativeBox({ label, value, placeholder, onChange, rows = 3, readOnly }: { label: string; value: string; placeholder: string; onChange: (v: string) => void; rows?: number; readOnly: boolean }) {
  return (
    <label className="flex flex-col gap-gutter-xs">
      <span className="eyebrow !text-amber-200">{label}</span>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={rows} readOnly={readOnly} className={cn(inputCls, "resize-y border-amber-300/20 bg-amber-400/[0.03] text-body-lg leading-relaxed print:hidden")} />
      {/* Versi cetak: teks biasa (textarea tidak tercetak utuh). */}
      <p className="hidden whitespace-pre-wrap text-body-lg leading-relaxed text-dark-on-surface print:block">{value || placeholder}</p>
    </label>
  );
}

export function BangsitBoard({ userName, canEdit, canApprove }: { userName: string; canEdit: boolean; canApprove: boolean }) {
  const qc = useQueryClient();
  const [today] = useState(() => opsDate(new Date()));
  const [preset, setPreset] = useState<"7" | "30" | "custom">("7");
  const [from, setFrom] = useState(() => addDays(opsDate(new Date()), -6));
  const [to, setTo] = useState(() => opsDate(new Date()));
  const [fronts, setFronts] = useState<Front[]>([...FRONTS]);
  const [clusters, setClusters] = useState<TeamCluster[]>([...TEAM_CLUSTERS]);
  const [title, setTitle] = useState("Bangsit Mingguan");
  const [nar, setNar] = useState<Narrative>({ alarm: "", kesimpulan: "", insight: "" });
  const [status] = useState<ReportStatus>("draft");
  const [err, setErr] = useState<string | null>(null);
  const [printedAt, setPrintedAt] = useState<string | null>(null);

  const snap = useBangsitSnapshot({ from, to, fronts, clusters });
  const list = useBangsitList();
  const save = useMutation({
    meta: { success: (submit) => (submit ? "Bangsit diajukan untuk review." : "Draft Bangsit disimpan.") },
    mutationFn: (submit: boolean) =>
      apiPost("/api/bangsit", { title, from, to, fronts, clusters, submit, narrative: { alarm: nar.alarm, kesimpulan: nar.kesimpulan, insight: nar.insight.split("\n").map((x) => x.trim()).filter(Boolean) } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bangsit"] }),
    onError: (e: Error) => setErr(e.message),
  });

  const setDays = (d: number) => { setFrom(addDays(today, -(d - 1))); setTo(today); };
  const toggle = <T,>(list: T[], v: T, set: (x: T[]) => void) => set(list.includes(v) ? (list.length > 1 ? list.filter((x) => x !== v) : list) : [...list, v]);

  const s = snap.data;
  const draft = s ? autoDraft(s) : { alarm: "", kesimpulan: "", insight: "" };
  const TOTAL = 7;
  const readOnly = !canEdit;
  const selected = useTargetStore((st) => st.selected);

  // Dibuat di browser dari snapshot yang sedang tampil, jadi angkanya sama dengan layar.
  function downloadExcel() {
    if (!s) return;
    // Narasi yang belum diisi analis memakai draf otomatis yang terlihat sebagai placeholder.
    const narrative = { alarm: nar.alarm || draft.alarm, kesimpulan: nar.kesimpulan || draft.kesimpulan, insight: nar.insight || draft.insight };
    const targets = s.fronts.flatMap((f) => selected[f].map((t) => t.label));
    const sheets = bangsitSheets(s, { title, narrative, targets, exporter: userName, exportedAt: new Date().toLocaleString("id-ID") });
    downloadBlob(buildXlsx(sheets) as BlobPart, XLSX_MIME, `bangsit-${s.from}-${s.to}.xlsx`);
    toast("success", "File Excel Bangsit diunduh.");
  }

  return (
    <div className="grid grid-cols-1 gap-gutter-lg 2xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col gap-gutter-lg">
        {/* Kontrol */}
        <div role="toolbar" aria-label="Periode dan cakupan" className="surface flex flex-wrap items-end gap-gutter-md p-gutter-md print:hidden">
          <div className="flex flex-col gap-1">
            <span className="eyebrow">Periode</span>
            <div className="flex flex-wrap items-center gap-gutter-xs">
              {([["7", "7 hari"], ["30", "30 hari"], ["custom", "Kustom"]] as const).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={preset === k} onClick={() => { setPreset(k); if (k !== "custom") setDays(Number(k)); }} className={btnTool}>{l}</button>
              ))}
              {preset === "custom" && (
                <>
                  <input type="date" aria-label="Dari" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className={cn(inputCls, "h-9 w-auto py-0")} />
                  <span className="text-dark-on-surface-variant">–</span>
                  <input type="date" aria-label="Sampai" value={to} min={from} max={today} onChange={(e) => e.target.value && setTo(e.target.value)} className={cn(inputCls, "h-9 w-auto py-0")} />
                </>
              )}
            </div>
          </div>
          <fieldset className="flex flex-col gap-1">
            <legend className="eyebrow mb-1">Front</legend>
            <div className="flex flex-wrap gap-gutter-xs">
              {FRONTS.map((f) => <button key={f} type="button" aria-pressed={fronts.includes(f)} onClick={() => toggle(fronts, f, setFronts)} className={btnTool}>{FRONT_META[f].label.replace("Front ", "")}</button>)}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-1">
            <legend className="eyebrow mb-1">Tim</legend>
            <div className="flex flex-wrap gap-gutter-xs">
              {TEAM_CLUSTERS.map((c) => <button key={c} type="button" aria-pressed={clusters.includes(c)} onClick={() => toggle(clusters, c, setClusters)} className={btnTool}>{TEAM_CLUSTER_META[c].short}</button>)}
            </div>
          </fieldset>
          <button type="button" onClick={downloadExcel} className={cn(btnSecondary, "w-full sm:ml-auto sm:w-auto")} disabled={!s}>
            <Icon name="table_rows" className="text-[18px]" /> Unduh Excel
          </button>
          <button type="button" onClick={() => { setPrintedAt(new Date().toLocaleString("id-ID")); requestAnimationFrame(() => window.print()); }} className={cn(btnSecondary, "w-full sm:w-auto")} disabled={!s}>
            <Icon name="print" className="text-[18px]" /> Cetak / PDF
          </button>
        </div>

        {snap.isError ? <EmptyState icon="cloud_off" title="Snapshot tidak dapat disusun" description={snap.error.message} /> : !s ? (
          <div className="flex flex-col gap-gutter-lg"><Skeleton className="h-64" /><Skeleton className="h-96" /></div>
        ) : (
          <div className={cn("flex flex-col gap-gutter-lg transition-opacity", snap.isFetching && "opacity-70")} aria-busy={snap.isFetching}>
            {/* 1. Sampul */}
            <section aria-label="Sampul" className="print-slide surface hud relative flex min-h-[260px] flex-col justify-between gap-gutter-lg overflow-hidden p-gutter-lg sm:min-h-[300px] sm:gap-gutter-xl sm:p-gutter-xl" style={{ background: "radial-gradient(900px 340px at 0% 0%, rgba(239,68,68,0.14), transparent 65%), radial-gradient(700px 300px at 100% 100%, rgba(34,211,238,0.12), transparent 60%)" }}>
              <div className="flex items-start justify-between gap-gutter-md">
                <span className="rounded border border-red-400/50 bg-red-500/15 px-2.5 py-1 font-mono text-[11px] tracking-[0.25em] text-red-200">RAHASIA</span>
                <span className="font-mono text-mono-sm text-dark-on-surface-variant">1 / {TOTAL}</span>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <span className="eyebrow !text-dark-primary">LENSA · Bangun Situasi</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} readOnly={readOnly} aria-label="Judul Bangsit" className="w-full min-w-0 bg-transparent font-display text-[28px] font-semibold leading-tight sm:text-[40px] text-dark-on-surface outline-none focus:underline focus:decoration-cyan-400/50" />
                <p className="text-body-md text-dark-on-surface-variant sm:text-body-lg">Periode {dLong(s.from)} – {dLong(s.to)} · pembanding {dLong(s.prevFrom)} – {dLong(s.prevTo)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-sm">
                {s.fronts.map((f) => <FrontBadge key={f} front={f} />)}
                <span className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />
                {s.clusters.map((c) => <TeamClusterBadge key={c} cluster={c} compact />)}
                <span className="w-full font-mono text-[11px] text-dark-on-surface-variant sm:ml-auto sm:w-auto">Data dibekukan {dShort(s.generatedAt)} {zoneLabel(new Date(s.generatedAt))}</span>
              </div>
            </section>

            {/* 2. Alarm Intelijen */}
            <Slide n={2} total={TOTAL} title="Alarm Intelijen" icon="notifications_active">
              <div className="grid grid-cols-2 gap-gutter-md xl:grid-cols-4">
                <KpiCard title="Aksi Gangguan" icon="crisis_alert" hex="#ef4444" value={s.incidents.total} delta={pctDelta(s.incidents.total, s.incidents.prevTotal)} goodWhenUp={false} />
                <KpiCard title="Korban Sipil" icon="diversity_3" hex="#f59e0b" value={s.incidents.victims.migrant + s.incidents.victims.oap} delta={pctDelta(s.incidents.victims.migrant + s.incidents.victims.oap, s.incidents.prevVictims.migrant + s.incidents.prevVictims.oap)} goodWhenUp={false} note="pendatang + OAP" />
                <KpiCard title="Laporan Masuk" icon="summarize" hex="#22d3ee" value={totalRow(s.kpi.rows).total} delta={pctDelta(totalRow(s.kpi.rows).total, totalRow(s.kpi.prev).total)} />
                <KpiCard title="Laporan Diteruskan" icon="forward_to_inbox" hex="#34d399" value={totalRow(s.kpi.rows).forwarded} delta={pctDelta(totalRow(s.kpi.rows).forwarded, totalRow(s.kpi.prev).forwarded)} />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <NarrativeBox label="Alarm Intelijen" value={nar.alarm} placeholder={draft.alarm} onChange={(v) => setNar((n) => ({ ...n, alarm: v }))} readOnly={readOnly} />
                {canEdit && <button type="button" onClick={() => setNar(draft)} className="self-start text-body-sm text-cyan-200 underline underline-offset-2 print:hidden">Gunakan draf otomatis untuk semua narasi</button>}
              </div>
            </Slide>

            {/* 3. Aksi Gangguan — waktu & wilayah */}
            <Slide n={3} total={TOTAL} title="Aksi Gangguan Keamanan" icon="crisis_alert">
              <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex items-baseline justify-between"><h3 className="eyebrow">Tren 12 bulan</h3><Legend items={[{ label: "Jumlah aksi", hex: "#ef4444" }]} /></div>
                  <TrendChart ariaLabel={`Tren aksi: ${s.incidents.monthly.map((m) => `${monthLabel(m.month)} ${m.count}`).join(", ")}`} labels={s.incidents.monthly.map((m) => monthLabel(m.month))} series={[{ key: "c", label: "Jumlah aksi", hex: "#ef4444", values: s.incidents.monthly.map((m) => m.count) }]} />
                </div>
                <div className="flex flex-col gap-gutter-sm">
                  <h3 className="eyebrow">Sebaran wilayah (periode)</h3>
                  {s.incidents.byRegency.length ? <RankedBars ariaLabel="Aksi per kabupaten" items={s.incidents.byRegency.map((r) => ({ label: r.regency, value: r.count, sub: `${r.victims} korban` }))} /> : <p className="text-body-sm text-dark-on-surface-variant">Tidak ada aksi pada periode ini.</p>}
                  {s.incidents.peakDay && <p className="mt-auto rounded-lg border border-amber-300/20 bg-amber-400/[0.06] px-gutter-md py-gutter-sm text-body-sm text-amber-100">Lonjakan: <strong>{s.incidents.peakDay.count} aksi</strong> pada {dLong(s.incidents.peakDay.date)}</p>}
                </div>
              </div>
            </Slide>

            {/* 4. Korban */}
            <Slide n={4} total={TOTAL} title="Korban & Pergeseran Sasaran" icon="personal_injury">
              <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-[minmax(0,1fr)_300px]">
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex items-baseline justify-between"><h3 className="eyebrow">Korban per bulan</h3><Legend items={(["migrant", "oap", "security"] as const).map((k) => ({ label: VICTIM_META[k].short, hex: VICTIM_META[k].hex }))} /></div>
                  <StackedBars ariaLabel="Korban per bulan" labels={s.incidents.monthly.map((m) => monthLabel(m.month))} stacks={(["migrant", "oap", "security"] as const).map((k) => ({ key: k, label: VICTIM_META[k].short, hex: VICTIM_META[k].hex, values: s.incidents.monthly.map((m) => m.victims[k]) }))} />
                </div>
                <TableScroll className="self-start">
                  <caption className="eyebrow mb-gutter-sm text-left">Periode vs pembanding</caption>
                  <thead><tr><th>Kategori</th><th className="text-right">Kini</th><th className="text-right">Lalu</th><th className="text-right">Δ</th></tr></thead>
                  <tbody>
                    {(["migrant", "oap", "security"] as const).map((k) => (
                      <tr key={k}>
                        <td><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: VICTIM_META[k].hex }} aria-hidden="true" />{VICTIM_META[k].short}</span></td>
                        <td className="text-right font-mono tabular-nums">{s.incidents.victims[k]}</td>
                        <td className="text-right font-mono tabular-nums text-dark-on-surface-variant">{s.incidents.prevVictims[k]}</td>
                        <td className="text-right"><DeltaPill delta={pctDelta(s.incidents.victims[k], s.incidents.prevVictims[k])} goodWhenUp={false} label="" /></td>
                      </tr>
                    ))}
                  </tbody>
                </TableScroll>
              </div>
            </Slide>

            {/* 5. Laporan harian per klaster substansi + KPI */}
            <Slide n={5} total={TOTAL} title="Laporan Harian: Substansi & KPI" icon="table_rows">
              <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-2">
                <TableScroll>
                  <caption className="eyebrow mb-gutter-sm text-left">Klaster substansi (substansi utama)</caption>
                  <thead><tr><th>Substansi</th><th className="text-right">Kini</th><th className="text-right">Lalu</th><th className="text-right">Δ</th></tr></thead>
                  <tbody>
                    {[...s.substances].sort((a, b) => b.count - a.count).map((r) => (
                      <tr key={r.substance}>
                        <td><span className="inline-flex items-center gap-1.5"><Icon name={SUBSTANCE_META[r.substance].icon} className="text-[16px]" style={{ color: SUBSTANCE_META[r.substance].hex }} />{SUBSTANCE_META[r.substance].label}</span></td>
                        <td className="text-right font-mono tabular-nums">{r.count}</td>
                        <td className="text-right font-mono tabular-nums text-dark-on-surface-variant">{r.prevCount}</td>
                        <td className="text-right"><DeltaPill delta={pctDelta(r.count, r.prevCount)} goodWhenUp={r.substance === "lainnya"} label="" /></td>
                      </tr>
                    ))}
                  </tbody>
                </TableScroll>
                <TableScroll className="self-start">
                  <caption className="eyebrow mb-gutter-sm text-left">KPI pelaporan per tim</caption>
                  <thead><tr><th>Tim</th><th className="text-right">Laporan</th><th className="text-right">Diteruskan</th><th className="text-right">Rasio</th><th className="text-right">Δ laporan</th></tr></thead>
                  <tbody>
                    {s.kpi.rows.map((r) => {
                      const p = s.kpi.prev.find((x) => x.teamCluster === r.teamCluster);
                      return (
                        <tr key={r.teamCluster ?? "total"} className={cn(!r.teamCluster && "font-semibold [&>td]:border-t [&>td]:border-white/15")}>
                          <td>{r.teamCluster ? <TeamClusterBadge cluster={r.teamCluster} compact /> : "Total"}</td>
                          <td className="text-right font-mono tabular-nums">{r.total}</td>
                          <td className="text-right font-mono tabular-nums text-emerald-300">{r.forwarded}</td>
                          <td className="text-right font-mono tabular-nums">{r.ratio === null ? "—" : `${r.ratio}%`}</td>
                          <td className="text-right"><DeltaPill delta={pctDelta(r.total, p?.total ?? 0)} label="" /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </TableScroll>
              </div>
            </Slide>

            {/* 6. Aktor & pergerakan */}
            <Slide n={6} total={TOTAL} title="Aktor Berpengaruh & Pergerakan" icon="hub">
              <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-2">
                <div className="flex flex-col gap-gutter-sm">
                  <h3 className="eyebrow">Skor pengaruh tertinggi (Peta Jaringan)</h3>
                  <ol className="flex flex-col gap-1">
                    {s.topEntities.map((e, i) => (
                      <li key={`${e.front}-${e.label}`} className="flex items-center gap-gutter-sm rounded-lg bg-white/[0.02] px-gutter-sm py-1.5">
                        <span className="w-5 font-mono text-mono-sm text-dark-on-surface-variant">{i + 1}</span>
                        <Icon name={NODE_ICON[e.nodeType]} className="text-[18px] text-dark-primary" />
                        <span className="min-w-0 flex-1 truncate text-body-md text-dark-on-surface">{e.label}</span>
                        <FrontBadge front={e.front} />
                        <span className="w-12 text-right font-mono text-mono-sm tabular-nums text-dark-on-surface">{e.score.toFixed(2)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="flex flex-col gap-gutter-sm">
                  <h3 className="eyebrow">Pergerakan terakhir orang dilacak</h3>
                  {s.recentMovements.length === 0 ? <p className="text-body-sm text-dark-on-surface-variant">—</p> : (
                    <ol className="relative flex flex-col gap-gutter-sm pl-gutter-lg before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-px before:bg-gradient-to-b before:from-cyan-400/60 before:to-transparent">
                      {s.recentMovements.map((m, i) => (
                        <li key={i} className="relative flex flex-col">
                          <span className="absolute -left-[22px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[#0a0f19] bg-dark-primary" aria-hidden="true" />
                          <span className="flex items-center gap-gutter-sm"><strong className="text-body-md text-dark-on-surface">{m.person}</strong><time className="font-mono text-[11px] text-dark-primary">{dShort(m.timestamp)}</time></span>
                          <span className="text-body-sm text-dark-on-surface-variant">{m.description ?? "—"}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            </Slide>

            {/* 7. Kesimpulan & insight */}
            <Slide n={7} total={TOTAL} title="Kesimpulan & Insight" icon="lightbulb">
              <NarrativeBox label="Kesimpulan" value={nar.kesimpulan} placeholder={draft.kesimpulan} onChange={(v) => setNar((n) => ({ ...n, kesimpulan: v }))} readOnly={readOnly} />
              <NarrativeBox label="Insight / rekomendasi (satu per baris)" value={nar.insight} placeholder={draft.insight} onChange={(v) => setNar((n) => ({ ...n, insight: v }))} rows={4} readOnly={readOnly} />
            </Slide>
          </div>
        )}
      </div>

      {/* Sisi kanan: status & arsip */}
      <aside className="flex flex-col gap-gutter-lg self-start print:hidden 2xl:sticky 2xl:top-20">
        <section aria-label="Status persetujuan" className="surface flex flex-col gap-gutter-md p-gutter-lg">
          <h2 className="eyebrow">Status · {REPORT_STATUS_META[status].label}</h2>
          <ol aria-label="Alur persetujuan" className="flex flex-col gap-1">
            {REPORT_STATUSES.map((st, i) => {
              const cur = REPORT_STATUSES.indexOf(status), done = i < cur, active = i === cur;
              return (
                <li key={st} aria-current={active ? "step" : undefined} className={cn("flex items-center gap-gutter-sm rounded-lg px-gutter-sm py-1.5", active && "bg-cyan-400/10")}>
                  <span className={cn("flex h-7 w-7 items-center justify-center rounded-full border", active ? "border-cyan-300 text-cyan-200 shadow-[0_0_12px_-2px_#22d3ee]" : done ? "border-cyan-400 bg-cyan-400 text-[#04060c]" : "border-white/15 text-dark-outline")}>
                    <Icon name={done ? "check" : REPORT_STATUS_META[st].icon} className="text-[16px]" />
                  </span>
                  <span className={cn("font-label text-label-lg", active ? "text-dark-on-surface" : done ? "text-dark-primary" : "text-dark-outline")}>{REPORT_STATUS_META[st].label}</span>
                </li>
              );
            })}
          </ol>
          <FormError message={err} />
          {canEdit && (
            <div className="flex flex-col gap-gutter-sm">
              <button type="button" disabled={save.isPending || !s} onClick={() => { setErr(null); save.mutate(false); }} className={btnSecondary}>Simpan Draft</button>
              <button type="button" disabled={save.isPending || !s} onClick={() => { setErr(null); save.mutate(true); }} className={btnPrimary}><Icon name="send" className="text-[18px]" /> Ajukan Review</button>
            </div>
          )}
          {canApprove && !canEdit && <p className="text-body-sm text-dark-on-surface-variant">Persetujuan tersedia setelah analis mengajukan review.</p>}
          <p className="text-[11px] leading-4 text-dark-on-surface-variant">Angka dibekukan saat disimpan, sehingga PDF tidak berubah ketika data panel berubah kemudian.</p>
        </section>
        <section aria-label="Arsip Bangsit" className="surface flex flex-col gap-gutter-sm p-gutter-lg">
          <h2 className="eyebrow">Arsip</h2>
          {list.isPending ? <Skeleton className="h-24" /> : list.isError ? <p className="text-body-sm text-red-300">{list.error.message}</p> : (
            <ul className="flex flex-col gap-1">
              {list.data.map((b) => (
                <li key={b.id} className="flex flex-col gap-0.5 rounded-lg border border-white/[0.06] px-gutter-sm py-gutter-sm">
                  <span className="flex items-center justify-between gap-gutter-sm"><span className="truncate text-body-md text-dark-on-surface">{b.title}</span><span className="font-mono text-[10.5px] text-dark-on-surface-variant">v{b.version}</span></span>
                  <span className="flex items-center justify-between font-mono text-[10.5px] text-dark-on-surface-variant"><span>{b.periodStart} – {b.periodEnd}</span><span className="uppercase">{REPORT_STATUS_META[b.status].label}</span></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>

      {/* Tanda air cetak */}
      <div className="print-watermark pointer-events-none fixed inset-0 z-50 hidden items-center justify-center" aria-hidden="true">
        <span className="-rotate-[28deg] whitespace-nowrap font-mono text-[34px] font-bold tracking-[0.3em] text-red-500/15">RAHASIA · {userName} · {printedAt}</span>
      </div>
    </div>
  );
}

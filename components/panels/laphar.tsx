"use client";

/**
 * Butir Laporan Harian (rev 1.2): rekap laporan harian berklaster substansi & klaster tim, KPI jumlah/diteruskan,
 * penerusan ke pimpinan, dan impor rekap manual (CSV). Menggantikan rekap Excel manual (dokumen §2.8).
 */
import { MediaField } from "@/components/forms/media-field";
import { isMediaAttachment, MediaGallery } from "@/components/shared/media-gallery";
import { UI_MODE } from "@/lib/mock-api";
import { mediaCount } from "@/lib/session-store";
import { uploadAttachment } from "@/lib/upload";
import { useZoneLabel } from "@/lib/time";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type ReactNode } from "react";
import { ChartFrame, KpiCard, useChartTooltip } from "@/components/charts/charts";
import { btnPrimary, btnSecondary, Field, FormError, inputCls, SourceTagFields, str, FormActions } from "@/components/forms/fields";
import { ClassificationBadge, LapharStatusChip, SourceBadge, SubstanceChip, TeamClusterBadge } from "@/components/shared/badges";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { apiPost } from "@/lib/client-api";
import { parseCsv } from "@/lib/csv";
import {
  LAPHAR_STATUSES,
  LAPHAR_STATUS_META,
  LAPHAR_SUBSTANCES,
  SUBSTANCE_META,
  TEAM_CLUSTERS,
  TEAM_CLUSTER_META,
  type Classification,
  type Front,
  type LapharItemDto,
  type LapharStatus,
  type LapharSubstance,
  type TeamCluster,
} from "@/lib/domain";
import { guessMapping, IMPORT_FIELDS, mapSubstance, parseDateId, type ImportField } from "@/lib/laphar-import";
import { addDays, dailySeries, kpiRows, officerRanking, opsDate, pctDelta, substanceCounts, totalRow, withPrevious } from "@/lib/metrics";
import { useAttachments, useLaphar } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { Button, SegmentedControl, ToolbarActions } from "@/components/ui";
import { Icon } from "@/components/ui/icon";

const nf = new Intl.NumberFormat("id-ID");
const PERIODS = [7, 30, 90] as const;
const monthTitle = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
const dayLabel = (ymd: string) => new Date(`${ymd}T00:00:00`).toLocaleDateString("id-ID", { day: "2-digit", month: "short" });

interface Filters { cluster: TeamCluster | "all"; substance: LapharSubstance | "all"; status: LapharStatus | "all"; q: string }

/* ───────── Ringkasan KPI & sebaran substansi ───────── */

function LapharSummary({ items, days, setDays }: { items: LapharItemDto[]; days: number; setDays: (d: number) => void }) {
  const [today] = useState(() => opsDate(new Date()));
  const p = withPrevious(addDays(today, -(days - 1)), today);
  const cur = totalRow(kpiRows(items, p.from, p.to));
  const prev = totalRow(kpiRows(items, p.prevFrom, p.prevTo));
  const series = dailySeries(items, p.from, p.to);
  const rows = kpiRows(items, p.from, p.to).filter((r) => r.teamCluster);
  const inPeriod = items.filter((i) => i.reportDate >= p.from && i.reportDate <= p.to && i.status !== "draft");
  const counts = substanceCounts(inPeriod);
  const sorted = [...LAPHAR_SUBSTANCES].sort((a, b) => counts[b] - counts[a]);
  const total = Math.max(1, inPeriod.length);
  const tt = useChartTooltip();

  const zone = useZoneLabel();
  return (
    <section aria-label="KPI pelaporan" className="flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <p className="text-body-sm text-dark-on-surface-variant">
          Periode <span className="font-mono text-dark-on-surface">{p.from} – {p.to}</span> ({zone}) · dibandingkan {p.prevFrom} – {p.prevTo}
        </p>
        <SegmentedControl label="Periode KPI" value={days} onChange={setDays} options={PERIODS.map((d) => ({ value: d, label: `${d} hari` }))} />
      </div>

      <div className="grid grid-cols-2 gap-gutter-md xl:grid-cols-4">
        <KpiCard title="Jumlah Laporan" icon="summarize" hex="#22d3ee" value={cur.total} delta={pctDelta(cur.total, prev.total)} spark={series.map((s) => s.total)} sparkLabels={series.map((s) => dayLabel(s.date))} />
        <KpiCard title="Laporan Diteruskan" icon="forward_to_inbox" hex="#34d399" value={cur.forwarded} delta={pctDelta(cur.forwarded, prev.forwarded)} spark={series.map((s) => s.forwarded)} sparkLabels={series.map((s) => dayLabel(s.date))} />
        <KpiCard className="col-span-2 sm:col-span-1" title="Rasio Diteruskan" icon="percent" hex="#a78bfa" value={cur.ratio === null ? null : nf.format(cur.ratio)} suffix="%" note={prev.ratio === null ? undefined : `periode lalu ${nf.format(prev.ratio)}%`} />
        <article className="surface col-span-2 flex min-w-0 flex-col gap-gutter-sm p-gutter-lg sm:col-span-1">
          <h3 className="eyebrow">Per Tim</h3>
          <table className="w-full text-body-sm">
            <thead className="sr-only"><tr><th>Tim</th><th>Laporan</th><th>Diteruskan</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.teamCluster} className="border-b border-white/[0.05] last:border-0">
                  <td className="py-1.5"><TeamClusterBadge cluster={r.teamCluster} compact /></td>
                  <td className="py-1.5 text-right font-mono tabular-nums text-dark-on-surface">{r.total}</td>
                  <td className="py-1.5 text-right font-mono tabular-nums text-emerald-300">{r.forwarded}</td>
                  <td className="w-12 py-1.5 text-right font-mono text-[11px] tabular-nums text-dark-on-surface-variant">{r.ratio === null ? "—" : `${Math.round(r.ratio)}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-auto text-[11px] text-dark-on-surface-variant">Laporan · Diteruskan · Rasio</p>
        </article>
      </div>

      <OfficerProductivity items={items} from={p.from} to={p.to} />

      <article className="surface flex flex-col gap-gutter-sm p-gutter-lg">
        <header className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
          <h3 className="eyebrow">Sebaran Klaster Substansi (substansi utama)</h3>
          <span className="font-mono text-mono-sm text-dark-on-surface-variant">{nf.format(inPeriod.length)} butir</span>
        </header>
        <ChartFrame tt={tt}>
          <div className="flex h-3 overflow-hidden rounded-full bg-white/[0.04]" role="img" aria-label={sorted.map((s) => `${SUBSTANCE_META[s].label} ${counts[s]}`).join(", ")}>
            {sorted.map((s) => counts[s] > 0 && (
              <span
                key={s}
                className={cn("transition-opacity", tt.activeKey !== null && tt.activeKey !== s && "opacity-40")}
                style={{ width: `${(counts[s] / total) * 100}%`, background: SUBSTANCE_META[s].hex }}
                {...tt.bind({ title: SUBSTANCE_META[s].label, rows: [{ label: "Butir laphar", value: nf.format(counts[s]), hex: SUBSTANCE_META[s].hex, strong: true }, { label: "Porsi", value: `${Math.round((counts[s] / total) * 100)}%` }] }, s)}
              />
            ))}
          </div>
        </ChartFrame>
        <ul className="grid grid-cols-2 gap-x-gutter-lg gap-y-1 sm:grid-cols-4">
          {sorted.map((s) => (
            <li key={s} className="flex items-center justify-between gap-gutter-sm text-body-sm">
              <span className="flex min-w-0 items-center gap-1.5 text-dark-on-surface-variant">
                <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: SUBSTANCE_META[s].hex }} aria-hidden="true" />
                <span className="truncate">{SUBSTANCE_META[s].short}</span>
              </span>
              <span className="font-mono tabular-nums text-dark-on-surface">{counts[s]}</span>
            </li>
          ))}
        </ul>
      </article>
    </section>
  );
}

/** Personil paling produktif (Anev): teratas tiap tim, atau peringkat lengkap satu tim. */
function OfficerProductivity({ items, from, to }: { items: LapharItemDto[]; from: string; to: string }) {
  const [team, setTeam] = useState<TeamCluster | "all">("all");
  const ranking = officerRanking(items, from, to);
  const rows = team === "all"
    ? TEAM_CLUSTERS.map((t) => ranking.find((r) => r.teamCluster === t)).filter((r) => r !== undefined).sort((a, b) => b.total - a.total)
    : ranking.filter((r) => r.teamCluster === team);
  const max = Math.max(1, ...rows.map((r) => r.total));

  return (
    <article className="surface flex flex-col gap-gutter-sm p-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h3 className="eyebrow">Personil Paling Produktif</h3>
          <p className="text-body-sm text-dark-on-surface-variant">{team === "all" ? "Teratas di tiap tim" : `Peringkat personil ${TEAM_CLUSTER_META[team].label}`} · laporan terkirim pada periode ini</p>
        </div>
        <select aria-label="Pilih tim untuk peringkat personil" value={team} onChange={(e) => setTeam(e.target.value as TeamCluster | "all")} className={cn(inputCls, "h-9 w-full py-0 sm:w-auto")}>
          <option value="all">Teratas tiap tim</option>
          {TEAM_CLUSTERS.map((c) => <option key={c} value={c}>{TEAM_CLUSTER_META[c].label}</option>)}
        </select>
      </header>
      {rows.length === 0 ? <EmptyState icon="person_off" title="Belum ada laporan" description="Tim ini belum mengirim laporan pada periode ini." /> : (
        <ol className="flex flex-col">
          {rows.map((r, i) => (
            <li key={`${r.teamCluster}:${r.officerCode}`} className="grid grid-cols-[20px_44px_auto_minmax(0,1fr)_auto] items-center gap-gutter-sm border-b border-white/[0.05] py-1.5 last:border-0">
              <span className="text-right font-mono text-[11px] tabular-nums text-dark-on-surface-variant">{i + 1}</span>
              <span className="font-mono text-mono-md text-dark-on-surface">{r.officerCode}</span>
              <span className="w-20"><TeamClusterBadge cluster={r.teamCluster} compact /></span>
              <span className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]" aria-hidden="true">
                <span className="block h-full rounded-full" style={{ width: `${(r.total / max) * 100}%`, background: TEAM_CLUSTER_META[r.teamCluster].hex }} />
              </span>
              <span className="whitespace-nowrap text-right font-mono text-mono-sm tabular-nums text-dark-on-surface">{r.total} laporan<span className="hidden text-emerald-300 sm:inline"> · {r.forwarded} diteruskan</span></span>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}

/* ───────── Form butir laporan harian ───────── */

function SubstancePicker({ value, primary, onChange }: { value: LapharSubstance[]; primary: LapharSubstance | null; onChange: (v: LapharSubstance[], p: LapharSubstance | null) => void }) {
  const toggle = (s: LapharSubstance) => {
    const on = value.includes(s);
    const next = on ? value.filter((x) => x !== s) : [...value, s];
    onChange(next, on && primary === s ? (next[0] ?? null) : primary ?? s);
  };
  return (
    <fieldset className="flex flex-col gap-gutter-sm">
      <legend className="mb-gutter-xs font-label text-label-sm uppercase tracking-[0.08em] text-dark-on-surface-variant">Klaster Substansi · klik untuk memilih, ★ untuk substansi utama</legend>
      <div className="flex flex-wrap gap-gutter-xs">
        {LAPHAR_SUBSTANCES.map((s) => {
          const on = value.includes(s), main = primary === s;
          const m = SUBSTANCE_META[s];
          return (
            <span key={s} className={cn("inline-flex items-center overflow-hidden rounded-full border transition-colors", on ? "" : "border-white/10 bg-white/[0.03]")} style={on ? { borderColor: `${m.hex}88`, background: `${m.hex}1c` } : undefined}>
              <button type="button" aria-pressed={on} onClick={() => toggle(s)} className="flex items-center gap-1 py-1 pl-2.5 pr-2 text-body-sm" style={{ color: on ? m.hex : undefined }}>
                <Icon name={m.icon} className="text-[16px]" />
                {m.label}
              </button>
              {on && (
                <button type="button" aria-pressed={main} aria-label={`Jadikan ${m.label} substansi utama`} onClick={() => onChange(value, s)} className="border-l px-1.5 py-1" style={{ borderColor: `${m.hex}55`, color: main ? m.hex : "#64748b" }}>
                  <span className="msym text-[16px]" aria-hidden="true" style={main ? { fontVariationSettings: "'FILL' 1" } : undefined}>star</span>
                </button>
              )}
            </span>
          );
        })}
      </div>
    </fieldset>
  );
}

function LapharItemForm({ front, clearance, defaultCluster, onDone }: { front: Front; clearance: Classification; defaultCluster: TeamCluster; onDone: () => void }) {
  const qc = useQueryClient();
  const [subs, setSubs] = useState<LapharSubstance[]>([]);
  const [primary, setPrimary] = useState<LapharSubstance | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [today] = useState(() => opsDate(new Date()));
  const [media, setMedia] = useState<File[]>([]);
  const m = useMutation({
    meta: { success: (v) => ((v as { submit: boolean }).submit ? "Butir laporan dikirim." : "Draft butir laporan disimpan.") },
    mutationFn: async (body: unknown) => {
      // Backend butir laporan belum ada: tolak lampiran daripada membuangnya diam-diam.
      if (!UI_MODE && media.length) throw new Error("Lampiran butir laporan belum didukung server.");
      const { id } = await apiPost<{ id: string }>("/api/laphar", body);
      const classification = (body as { classification: Classification }).classification;
      for (const file of media) await uploadAttachment(file, { resourceType: "laphar_items", resourceId: id, front, classification });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["laphar", front] }); qc.invalidateQueries({ queryKey: ["kpi"] }); onDone(); },
    onError: (e: Error) => setErr(e.message),
  });

  return (
    <form
      className="flex flex-col gap-gutter-lg"
      onSubmit={(e) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const f = new FormData(e.currentTarget);
        if (!primary || subs.length === 0) return setErr("Pilih minimal satu klaster substansi.");
        setErr(null);
        m.mutate({
          front,
          teamCluster: str(f, "teamCluster"),
          reportDate: str(f, "reportDate"),
          officerCode: str(f, "officerCode"),
          informant: str(f, "informant"),
          keyFigure: str(f, "keyFigure"),
          locationName: str(f, "locationName"),
          summary: str(f, "summary"),
          remarks: str(f, "remarks"),
          substanceNote: str(f, "substanceNote"),
          substances: subs,
          substancePrimary: primary,
          source: str(f, "teamCluster"),
          classification: str(f, "classification"),
          reliability: str(f, "reliability"),
          infoQuality: str(f, "infoQuality"),
          submit: submitter?.value === "submit",
        });
      }}
    >
      <div className="grid gap-gutter-md sm:grid-cols-3">
        <Field label="Tanggal"><input name="reportDate" type="date" required defaultValue={today} className={inputCls} /></Field>
        <Field label="Tim (sumber input)">
          <select name="teamCluster" defaultValue={defaultCluster} className={inputCls}>
            {TEAM_CLUSTERS.map((c) => <option key={c} value={c}>{TEAM_CLUSTER_META[c].label}</option>)}
          </select>
        </Field>
        <Field label="Petugas"><input name="officerCode" required maxLength={40} placeholder="Kode petugas" className={inputCls} /></Field>
        <Field label="Sumber / Informan"><input name="informant" maxLength={200} placeholder="mis. Warga kampung (S-12)" className={inputCls} /></Field>
        <Field label="Tokoh YDM / Sasaran Antara"><input name="keyFigure" maxLength={200} className={inputCls} /></Field>
        <Field label="Lokasi"><input name="locationName" maxLength={160} className={inputCls} /></Field>
      </div>
      <SubstancePicker value={subs} primary={primary} onChange={(v, p) => { setSubs(v); setPrimary(p); }} />
      {subs.includes("lainnya") && <Field label="Keterangan substansi Lainnya"><input name="substanceNote" required maxLength={500} className={inputCls} /></Field>}
      <Field label="Inti Laporan"><textarea name="summary" required rows={4} maxLength={4000} className={inputCls} /></Field>
      <Field label="Keterangan"><input name="remarks" maxLength={1000} className={inputCls} /></Field>
      <MediaField files={media} onChange={setMedia} />
      <SourceTagFields clearance={clearance} hideSource minLevel={2} />
      <FormError message={err} />
      <FormActions>
        <button type="submit" value="draft" disabled={m.isPending} className={btnSecondary}>Simpan Draft</button>
        <button type="submit" value="submit" disabled={m.isPending} className={btnPrimary}>
          <Icon name="send" className="text-[18px]" /> Kirim
        </button>
      </FormActions>
    </form>
  );
}

/* ───────── Teruskan ───────── */

function ForwardForm({ item, onDone }: { item: LapharItemDto; onDone: () => void }) {
  const qc = useQueryClient();
  const [err, setErr] = useState<string | null>(null);
  const m = useMutation({
    meta: { success: "Laporan diteruskan." },
    mutationFn: (forwardedTo: string) => apiPost(`/api/laphar/${item.id}/forward`, { forwardedTo }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["laphar"] }); qc.invalidateQueries({ queryKey: ["kpi"] }); onDone(); },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <form className="flex flex-col gap-gutter-lg" onSubmit={(e) => { e.preventDefault(); m.mutate(str(new FormData(e.currentTarget), "forwardedTo") ?? ""); }}>
      <blockquote className="rounded-xl border border-white/10 bg-black/25 p-gutter-md text-body-md text-dark-on-surface">
        <div className="mb-gutter-xs flex flex-wrap gap-gutter-xs"><SubstanceChip substance={item.substancePrimary} primary /><TeamClusterBadge cluster={item.teamCluster} compact /></div>
        {item.summary}
      </blockquote>
      <Field label="Diteruskan kepada" hint="Penerusan dicatat di audit log dan dihitung dalam KPI “Laporan Diteruskan”.">
        <select name="forwardedTo" className={inputCls} defaultValue="Pimpinan Satgas">
          {["Pimpinan Satgas", "Komando Atas", "Satuan Wilayah"].map((t) => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <FormError message={err} />
      <FormActions>
        <button type="button" onClick={onDone} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}><Icon name="forward_to_inbox" className="text-[18px]" /> Teruskan</button>
      </FormActions>
    </form>
  );
}

/* ───────── Impor CSV ───────── */

function ImportForm({ front, defaultCluster, clearance, onDone }: { front: Front; defaultCluster: TeamCluster; clearance: Classification; onDone: () => void }) {
  const [rows, setRows] = useState<string[][] | null>(null);
  const [mapping, setMapping] = useState<Record<ImportField, number | null> | null>(null);
  const [cluster, setCluster] = useState<TeamCluster>(defaultCluster);
  const [err, setErr] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const m = useMutation({
    meta: { success: "Rekap laporan diimpor." },
    mutationFn: (body: unknown) => apiPost("/api/laphar/import", body),
    onSuccess: onDone,
    onError: (e: Error) => setErr(e.message),
  });

  const header = rows?.[0] ?? [];
  const body = rows?.slice(1) ?? [];
  const mapped = (() => {
    if (!mapping) return [];
    const get = (r: string[], k: ImportField) => (mapping[k] === null ? "" : (r[mapping[k]!] ?? "").trim());
    return body.map((r) => {
      const sub = mapSubstance(get(r, "substance"));
      return {
        reportDate: parseDateId(get(r, "reportDate")),
        officerCode: get(r, "officerCode"),
        informant: get(r, "informant") || undefined,
        keyFigure: get(r, "keyFigure") || undefined,
        summary: get(r, "summary"),
        remarks: get(r, "remarks") || undefined,
        substancePrimary: sub.substance,
        substances: [sub.substance],
        substanceNote: sub.note ?? undefined,
      };
    });
  })();
  const invalid = mapped.filter((r) => !r.reportDate || !r.officerCode || !r.summary).length;

  return (
    <div className="flex flex-col gap-gutter-lg">
      <p className="text-body-md text-dark-on-surface-variant">
        Unggah rekap laporan harian dalam format CSV (simpan dari Excel sebagai <span className="font-mono">CSV UTF-8</span>). Kolom dikenali otomatis: Tanggal, Petugas, Sumber, Tokoh YDM/Sasaran Antara, Klaster, Inti Laporan, Ket. Kode klaster yang tidak dikenal masuk ke <em>Lainnya</em> dengan catatan kode asal.
      </p>
      <label className={cn(btnSecondary, "cursor-pointer self-start")}>
        <Icon name="upload_file" className="text-[18px]" /> {fileName ?? "Pilih file CSV"}
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 2_000_000) return setErr("File terlalu besar (maks 2 MB).");
            const parsed = parseCsv(await file.text());
            if (parsed.length < 2) return setErr("File tidak berisi baris data.");
            setErr(null);
            setFileName(file.name);
            setRows(parsed);
            setMapping(guessMapping(parsed[0]));
          }}
        />
      </label>

      {rows && mapping && (
        <>
          <fieldset className="grid gap-gutter-sm rounded-xl border border-white/10 p-gutter-md sm:grid-cols-2">
            <legend className="eyebrow px-gutter-xs">Pemetaan kolom</legend>
            {IMPORT_FIELDS.map((fdef) => (
              <Field key={fdef.key} label={`${fdef.label}${fdef.required ? " *" : ""}`}>
                <select value={mapping[fdef.key] ?? ""} onChange={(e) => setMapping({ ...mapping, [fdef.key]: e.target.value === "" ? null : Number(e.target.value) })} className={inputCls}>
                  <option value="">— tidak ada —</option>
                  {header.map((h, i) => <option key={i} value={i}>{h || `Kolom ${i + 1}`}</option>)}
                </select>
              </Field>
            ))}
            <Field label="Tim untuk semua baris">
              <select value={cluster} onChange={(e) => setCluster(e.target.value as TeamCluster)} className={inputCls}>
                {TEAM_CLUSTERS.map((c) => <option key={c} value={c}>{TEAM_CLUSTER_META[c].label}</option>)}
              </select>
            </Field>
          </fieldset>

          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="data-table min-w-[640px]">
              <thead><tr><th>Tanggal</th><th>Petugas</th><th>Substansi</th><th>Inti Laporan</th></tr></thead>
              <tbody>
                {mapped.slice(0, 6).map((r, i) => (
                  <tr key={i} className={cn(!r.reportDate || !r.officerCode || !r.summary ? "bg-red-500/[0.06]" : undefined)}>
                    <td className="font-mono text-mono-sm">{r.reportDate ?? <span className="text-red-300">tidak valid</span>}</td>
                    <td>{r.officerCode || <span className="text-red-300">kosong</span>}</td>
                    <td><SubstanceChip substance={r.substancePrimary} /></td>
                    <td className="max-w-[320px] truncate">{r.summary || <span className="text-red-300">kosong</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-body-sm text-dark-on-surface-variant">
            {nf.format(mapped.length)} baris terbaca{mapped.length > 6 ? " (6 pertama ditampilkan)" : ""}
            {invalid > 0 && <span className="text-red-300"> · {invalid} baris belum valid</span>}
          </p>
        </>
      )}
      <FormError message={err} />
      <FormActions>
        <button type="button" onClick={onDone} className={btnSecondary}>Batal</button>
        <button
          type="button"
          disabled={!mapped.length || invalid > 0 || m.isPending}
          className={btnPrimary}
          onClick={() => m.mutate({ front, rows: mapped.map((r) => ({ ...r, teamCluster: cluster, source: cluster, classification: clearance === "terbatas" ? "terbatas" : "rahasia", submit: true })) })}
        >
          <Icon name="publish" className="text-[18px]" /> Impor {mapped.length ? nf.format(mapped.length) : ""} butir
        </button>
      </FormActions>
    </div>
  );
}

/* ───────── Tabel per bulan ───────── */

function LapharRow({ it, no, canApprove, onForward, onView }: { it: LapharItemDto; no: number; canApprove: boolean; onForward: (it: LapharItemDto) => void; onView: (it: LapharItemDto) => void }) {
  const attached = UI_MODE ? mediaCount("laphar_items", it.id) : 0;
  return (
      <tr className={cn("align-top", it.status === "draft" && "opacity-70")}>
        <td className="w-10 font-mono text-mono-sm tabular-nums text-dark-on-surface-variant">{no}</td>
        <td className="whitespace-nowrap font-mono text-mono-sm tabular-nums">{dayLabel(it.reportDate)}</td>
        <td><span className="font-mono text-mono-sm">{it.officerCode}</span><TeamClusterBadge cluster={it.teamCluster} compact className="mt-1 flex w-fit" /></td>
        <td className="max-w-[160px] text-body-sm text-dark-on-surface-variant">{it.informant ?? "—"}</td>
        <td className="max-w-[140px] text-body-sm">{it.keyFigure ?? "—"}</td>
        <td>
          <div className="flex flex-col items-start gap-1">
            <SubstanceChip substance={it.substancePrimary} primary />
            {it.substances.filter((s) => s !== it.substancePrimary).map((s) => <SubstanceChip key={s} substance={s} />)}
          </div>
        </td>
        <td className="min-w-[280px]">
          <button type="button" onClick={() => onView(it)} className="line-clamp-2 text-left text-body-sm text-dark-on-surface hover:text-dark-primary">{it.summary}</button>
          {attached > 0 && <span className="mt-1 flex items-center gap-1 text-body-sm text-dark-on-surface-variant"><Icon name="attach_file" className="text-[16px]" />{attached} media</span>}
        </td>
        <td className="whitespace-nowrap"><LapharStatusChip status={it.status} /></td>
        <td className="whitespace-nowrap text-right">
          <button type="button" onClick={() => onView(it)} className="mr-1 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-dark-on-surface-variant hover:bg-white/[0.06] hover:text-dark-on-surface" aria-label="Lihat detail" title="Lihat detail">
            <Icon name="visibility" className="text-[16px]" />
          </button>
          {canApprove && it.status === "submitted" && (
            <button type="button" onClick={() => onForward(it)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-300/25 bg-cyan-400/10 text-cyan-200 hover:bg-cyan-400/20" aria-label="Teruskan butir ini" title="Teruskan">
              <Icon name="forward_to_inbox" className="text-[16px]" />
            </button>
          )}
        </td>
      </tr>
  );
}

function LapharDetail({ item: it }: { item: LapharItemDto }) {
  const attachments = useAttachments("laphar_items", it.id);
  const rows: [string, ReactNode][] = [
    ["Tanggal", dayLabel(it.reportDate)],
    ["Petugas", it.officerCode],
    ["Tim", <TeamClusterBadge key="t" cluster={it.teamCluster} />],
    ["Sumber / Informan", it.informant ?? "—"],
    ["Tokoh YDM / Sas Antara", it.keyFigure ?? "—"],
    ["Lokasi", it.locationName ?? "—"],
    ["Keterangan", it.remarks ?? "—"],
    ["Diteruskan", it.forwardedAt ? `${it.forwardedTo} · ${new Date(it.forwardedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}` : "—"],
  ];
  if (it.substanceNote) rows.push(["Catatan substansi", it.substanceNote]);
  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <LapharStatusChip status={it.status} />
        <SourceBadge source={it.source} />
        <ClassificationBadge level={it.classification} />
        {it.substances.map((s) => <SubstanceChip key={s} substance={s} primary={s === it.substancePrimary} />)}
      </div>
      <section className="flex flex-col gap-gutter-xs">
        <h3 className="eyebrow">Inti Laporan</h3>
        <p className="whitespace-pre-wrap break-words text-body-md text-dark-on-surface">{it.summary}</p>
      </section>
      <dl className="grid gap-gutter-md rounded-xl border border-white/[0.07] bg-white/[0.02] p-gutter-md sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col items-start gap-1">
            <dt className="text-body-sm text-dark-on-surface-variant">{label}</dt>
            <dd className="break-words text-body-md text-dark-on-surface">{value}</dd>
          </div>
        ))}
      </dl>
      <section className="flex flex-col gap-gutter-sm">
        <h3 className="eyebrow">Foto &amp; Video</h3>
        {attachments.isPending ? <Skeleton className="h-28" /> : attachments.isError ? <FormError message="Lampiran belum tersedia." /> : <MediaGallery items={attachments.data.filter(isMediaAttachment)} />}
      </section>
    </div>
  );
}

export function LapharBoard({ front, clearance, canWrite, canApprove, defaultCluster }: { front: Front; clearance: Classification; canWrite: boolean; canApprove: boolean; defaultCluster: TeamCluster | null }) {
  const q = useLaphar(front);
  const [days, setDays] = useState(30);
  const [filters, setFilters] = useState<Filters>({ cluster: "all", substance: "all", status: "all", q: "" });
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [viewing, setViewing] = useState<LapharItemDto | null>(null);
  const [forwarding, setForwarding] = useState<LapharItemDto | null>(null);

  const visible = useMemo(() => {
    const needle = filters.q.trim().toLowerCase();
    return (q.data ?? []).filter(
      (i) =>
        (filters.cluster === "all" || i.teamCluster === filters.cluster) &&
        (filters.substance === "all" || i.substances.includes(filters.substance)) &&
        (filters.status === "all" || i.status === filters.status) &&
        (!needle || [i.summary, i.informant, i.keyFigure, i.officerCode, i.locationName].some((x) => x?.toLowerCase().includes(needle))),
    );
  }, [q.data, filters]);

  const months = useMemo(() => {
    const map = new Map<string, LapharItemDto[]>();
    for (const it of visible) map.set(it.reportDate.slice(0, 7), [...(map.get(it.reportDate.slice(0, 7)) ?? []), it]);
    return [...map.entries()];
  }, [visible]);

  if (q.isPending) return <div className="flex flex-col gap-gutter-md"><Skeleton className="h-36" /><Skeleton className="h-96" /></div>;
  if (q.isError) return <EmptyState icon="cloud_off" title="Butir laporan harian tidak dapat dimuat" description={q.error.message} />;

  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters((f) => ({ ...f, [k]: v }));
  const cluster: TeamCluster = defaultCluster ?? "timsus";

  return (
    <div className="flex flex-col gap-gutter-lg">
      <LapharSummary items={q.data} days={days} setDays={setDays} />

      <section aria-label="Daftar butir laphar" className="surface flex flex-col">
        <header className="flex flex-wrap items-end justify-between gap-gutter-md border-b border-white/[0.06] px-gutter-lg py-gutter-md sm:px-gutter-xl">
          <div className="grid w-full grid-cols-1 gap-gutter-sm sm:flex sm:w-auto sm:flex-wrap sm:items-end">
            <label className="relative">
              <span className="sr-only">Cari butir laporan harian</span>
              <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-dark-outline" />
              <input value={filters.q} onChange={(e) => set("q", e.target.value)} placeholder="Cari inti laporan, sumber, tokoh…" className={cn(inputCls, "w-full pl-9 sm:w-64")} />
            </label>
            <select aria-label="Filter tim" value={filters.cluster} onChange={(e) => set("cluster", e.target.value as Filters["cluster"])} className={cn(inputCls, "w-full sm:w-auto")}>
              <option value="all">Semua tim</option>
              {TEAM_CLUSTERS.map((c) => <option key={c} value={c}>{TEAM_CLUSTER_META[c].label}</option>)}
            </select>
            <select aria-label="Filter substansi" value={filters.substance} onChange={(e) => set("substance", e.target.value as Filters["substance"])} className={cn(inputCls, "w-full sm:w-auto")}>
              <option value="all">Semua substansi</option>
              {LAPHAR_SUBSTANCES.map((s) => <option key={s} value={s}>{SUBSTANCE_META[s].label}</option>)}
            </select>
            <select aria-label="Filter status" value={filters.status} onChange={(e) => set("status", e.target.value as Filters["status"])} className={cn(inputCls, "w-full sm:w-auto")}>
              <option value="all">Semua status</option>
              {LAPHAR_STATUSES.map((s) => <option key={s} value={s}>{LAPHAR_STATUS_META[s].label}</option>)}
            </select>
          </div>
          {canWrite && (
            <ToolbarActions className="flex-wrap [&>*]:flex-auto">
              {/* flex-auto + wrap: label panjang tidak terlipat; bila tak muat, tombol utama turun ke baris sendiri. */}
              <Button variant="tool" icon="upload_file" onClick={() => setImporting(true)} className="justify-center whitespace-nowrap"> Impor CSV</Button>
              <Button variant="primary" icon="add" onClick={() => setCreating(true)} className="justify-center whitespace-nowrap"> Butir Laporan Harian</Button>
            </ToolbarActions>
          )}
        </header>

        {months.length === 0 ? (
          <EmptyState icon="filter_alt_off" title="Tidak ada butir yang cocok" description="Ubah atau kosongkan filter." className="py-gutter-xl" />
        ) : (
          <div className="overflow-x-auto">
            {months.map(([ym, list]) => {
              const counts = substanceCounts(list.filter((i) => i.status !== "draft"));
              return (
                <section key={ym} aria-label={monthTitle(ym)}>
                  <header className="sticky left-0 flex flex-wrap items-center gap-gutter-sm border-b border-white/[0.06] bg-white/[0.02] px-gutter-lg py-gutter-sm sm:px-gutter-xl">
                    <h3 className="font-display text-[15px] font-semibold capitalize text-dark-on-surface">{monthTitle(ym)}</h3>
                    <span className="font-mono text-mono-sm text-dark-on-surface-variant">{list.length} butir</span>
                    <span className="flex flex-wrap gap-1">
                      {LAPHAR_SUBSTANCES.filter((s) => counts[s] > 0).map((s) => (
                        <span key={s} className="rounded-full px-1.5 font-mono text-[10.5px] tabular-nums" style={{ color: SUBSTANCE_META[s].hex, background: `${SUBSTANCE_META[s].hex}14` }} title={SUBSTANCE_META[s].label}>
                          {SUBSTANCE_META[s].short} {counts[s]}
                        </span>
                      ))}
                    </span>
                  </header>
                  <table className="data-table min-w-[1080px]">
                    <thead>
                      <tr><th>No</th><th>Tanggal</th><th>Petugas</th><th>Sumber</th><th>Tokoh YDM / Sas Antara</th><th>Klaster</th><th>Inti Laporan</th><th>Status</th><th><span className="sr-only">Aksi</span></th></tr>
                    </thead>
                    <tbody>
                      {list.map((it, i) => <LapharRow key={it.id} it={it} no={i + 1} canApprove={canApprove} onForward={setForwarding} onView={setViewing} />)}
                    </tbody>
                  </table>
                </section>
              );
            })}
          </div>
        )}
      </section>

      <Modal open={creating} title="Butir Laporan Harian Baru" wide onClose={() => setCreating(false)}>
        <LapharItemForm front={front} clearance={clearance} defaultCluster={cluster} onDone={() => setCreating(false)} />
      </Modal>
      <Modal open={importing} title="Impor Rekap Laporan Harian (CSV)" wide onClose={() => setImporting(false)}>
        <ImportForm front={front} clearance={clearance} defaultCluster={cluster} onDone={() => setImporting(false)} />
      </Modal>
      <Modal open={viewing !== null} title="Detail Butir Laporan Harian" wide onClose={() => setViewing(null)}>
        {viewing && <LapharDetail item={viewing} />}
      </Modal>
      <Modal open={forwarding !== null} title="Teruskan Butir Laporan Harian" onClose={() => setForwarding(null)}>
        {forwarding && <ForwardForm item={forwarding} onDone={() => setForwarding(null)} />}
      </Modal>
    </div>
  );
}

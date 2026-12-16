"use client";

/**
 * Panel 5 — Aksi Gangguan Keamanan (rev 1.2, dokumen §2.3 & §5.4).
 * Daftar aksi (tanggal, tempat, pelaku, metode, korban pendatang/OAP/aparat) dalam peta sebaran dan grafik
 * berdasarkan waktu serta korban. Grafik, peta, dan tabel saling memfilter (klik bulan / kabupaten / titik).
 */
import { localInputValue, zoneLabel } from "@/lib/time";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChartFrame, KpiCard, Legend, monthLabel, RankedBars, StackedBars, TrendChart, useChartTooltip } from "@/components/charts/charts";
import { btnPrimary, btnSecondary, Field, FormError, inputCls, numOrUndef, SourceTagFields, str, FormActions } from "@/components/forms/fields";
import { ClassificationBadge, SourceBadge } from "@/components/shared/badges";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { Button, Card, EmptyState, FilterChip, Icon, SegmentedControl, TableScroll, Toolbar, ToolbarActions } from "@/components/ui";
import { IncidentMap, type IncidentLayer } from "@/components/panels/incident-map";
import { apiPost } from "@/lib/client-api";
import { INCIDENT_METHODS, METHOD_META, VICTIM_KINDS, VICTIM_META, type Classification, type Front, type IncidentMethod, type SecurityIncidentDto } from "@/lib/domain";
import { addDays, byPerpetrator, byRegency, incidentDate, monthlyIncidents, monthRange, opsDate, perpetratorKey, pctDelta, peakDay, sumVictims, victimTotals } from "@/lib/metrics";
import { useIncidents } from "@/lib/queries";
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("id-ID");
const dtf = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" });
const tf = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false });
const PROVINCES = ["Papua Pegunungan", "Papua Tengah", "Papua", "Papua Selatan", "Papua Barat", "Papua Barat Daya"];

type PeriodKey = "12m" | "ytd" | "prev-year" | "all";

/** Batas periode + pembanding (periode yang sama setahun sebelumnya — pola “Jan–Agu 2026 vs 2025”). */
function periodBounds(key: PeriodKey, today: string) {
  const y = Number(today.slice(0, 4));
  const shiftYear = (d: string, n: number) => `${Number(d.slice(0, 4)) + n}${d.slice(4)}`;
  let from: string, to: string, label: string;
  switch (key) {
    case "ytd": from = `${y}-01-01`; to = today; label = `Jan–${monthLabel(today.slice(0, 7), false)} ${y}`; break;
    case "prev-year": from = `${y - 1}-01-01`; to = `${y - 1}-12-31`; label = `Tahun ${y - 1}`; break;
    case "all": from = "2000-01-01"; to = today; label = "Seluruh data"; break;
    default: from = addDays(today, -364); to = today; label = "12 bulan terakhir";
  }
  return { from, to, label, prevFrom: shiftYear(from, -1), prevTo: shiftYear(to, -1), comparable: key !== "all" };
}

/* ───────── Form ───────── */

function IncidentForm({ front, clearance, position, regencies, perpetrators, onDone }: { front: Front; clearance: Classification; position: { lat: number; lng: number } | null; regencies: string[]; perpetrators: string[]; onDone: () => void }) {
  const qc = useQueryClient();
  const [method, setMethod] = useState<IncidentMethod>("penembakan");
  const [err, setErr] = useState<string | null>(null);
  const m = useMutation({
    meta: { success: "Kejadian dicatat." },
    mutationFn: (body: unknown) => apiPost("/api/incidents", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["incidents", front] }); onDone(); },
    onError: (e: Error) => setErr(e.message),
  });
  // Waktu perangkat untuk input datetime-local (diambil sekali saat form dibuka).
  const [now] = useState(() => localInputValue());

  return (
    <form
      className="flex flex-col gap-gutter-lg"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const at = str(f, "occurredAt");
        setErr(null);
        m.mutate({
          front,
          occurredAt: at ? new Date(at).toISOString() : undefined,
          locationName: str(f, "locationName"),
          district: str(f, "district"),
          regency: str(f, "regency"),
          province: str(f, "province"),
          latitude: numOrUndef(f, "latitude"),
          longitude: numOrUndef(f, "longitude"),
          perpetrator: str(f, "perpetrator"),
          method,
          methodNote: str(f, "methodNote"),
          victimsMigrant: numOrUndef(f, "victimsMigrant") ?? 0,
          victimsOap: numOrUndef(f, "victimsOap") ?? 0,
          victimsSecurity: numOrUndef(f, "victimsSecurity") ?? 0,
          chronology: str(f, "chronology"),
          source: str(f, "source"),
          classification: str(f, "classification"),
          reliability: str(f, "reliability"),
          infoQuality: str(f, "infoQuality"),
        });
      }}
    >
      <div className="grid gap-gutter-md sm:grid-cols-2">
        <Field label={`Tanggal & jam (${zoneLabel()})`}><input name="occurredAt" type="datetime-local" required defaultValue={now} className={inputCls} /></Field>
        <Field label="Pelaku" hint="Pilih nama yang sudah ada agar jumlah aksinya tergabung">
          <input name="perpetrator" required maxLength={200} list="perpetrator-list" placeholder="Kelompok / individu" className={inputCls} />
          <datalist id="perpetrator-list">{perpetrators.map((p) => <option key={p} value={p} />)}</datalist>
        </Field>
        <Field label="Tempat"><input name="locationName" required maxLength={160} placeholder="mis. Ruas jalan Dekai–Seradala" className={inputCls} /></Field>
        <Field label="Distrik"><input name="district" maxLength={120} className={inputCls} /></Field>
        <Field label="Kabupaten">
          <input name="regency" required maxLength={120} list="regency-list" className={inputCls} />
          <datalist id="regency-list">{regencies.map((r) => <option key={r} value={r} />)}</datalist>
        </Field>
        <Field label="Provinsi">
          <select name="province" required defaultValue="Papua Pegunungan" className={inputCls}>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select>
        </Field>
        <Field label="Lintang" hint={position ? "Diambil dari titik di peta" : "Atau gunakan “Tandai di peta”"}><input name="latitude" type="number" step="any" min={-90} max={90} required defaultValue={position?.lat.toFixed(5)} className={inputCls} /></Field>
        <Field label="Bujur"><input name="longitude" type="number" step="any" min={-180} max={180} required defaultValue={position?.lng.toFixed(5)} className={inputCls} /></Field>
      </div>
      <fieldset className="flex flex-col gap-gutter-sm">
        <legend className="mb-gutter-xs font-label text-label-sm uppercase tracking-[0.08em] text-dark-on-surface-variant">Metode</legend>
        <div className="flex flex-wrap gap-gutter-xs">
          {INCIDENT_METHODS.map((k) => (
            <button key={k} type="button" aria-pressed={method === k} onClick={() => setMethod(k)} className={cn("rounded-full border px-2.5 py-1 text-body-sm transition-colors", method === k ? "" : "border-white/10 bg-white/[0.03] text-dark-on-surface-variant hover:text-dark-on-surface")} style={method === k ? { borderColor: `${METHOD_META[k].hex}99`, background: `${METHOD_META[k].hex}22`, color: METHOD_META[k].hex } : undefined}>
              {METHOD_META[k].label}
            </button>
          ))}
        </div>
        {method === "lainnya" && <input name="methodNote" required maxLength={300} placeholder="Keterangan metode" aria-label="Keterangan metode" className={inputCls} />}
      </fieldset>
      <fieldset className="grid grid-cols-3 gap-gutter-md">
        <legend className="mb-gutter-xs font-label text-label-sm uppercase tracking-[0.08em] text-dark-on-surface-variant">Korban (jiwa)</legend>
        {(["victimsMigrant", "victimsOap", "victimsSecurity"] as const).map((k, i) => {
          const v = VICTIM_META[(["migrant", "oap", "security"] as const)[i]];
          return (
            <Field key={k} label={v.short}>
              <input name={k} type="number" min={0} max={10000} defaultValue={0} className={inputCls} style={{ borderColor: `${v.hex}55` }} />
            </Field>
          );
        })}
      </fieldset>
      <Field label="Kronologi singkat"><textarea name="chronology" rows={3} maxLength={4000} className={inputCls} /></Field>
      <SourceTagFields clearance={clearance} minLevel={2} defaultClassification="rahasia" />
      <FormError message={err} />
      <FormActions>
        <button type="button" onClick={onDone} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}><Icon name="save" className="text-[18px]" /> Simpan Kejadian</button>
      </FormActions>
    </form>
  );
}

/* ───────── Panel ───────── */

export function SecurityIncidents({ front, clearance, canWrite }: { front: Front; clearance: Classification; canWrite: boolean }) {
  const q = useIncidents(front);
  const [today] = useState(() => opsDate(new Date()));
  const [period, setPeriod] = useState<PeriodKey>("12m");
  const [method, setMethod] = useState<IncidentMethod | "all">("all");
  const [month, setMonth] = useState<string | null>(null);
  const [regency, setRegency] = useState<string | null>(null);
  const [perp, setPerp] = useState<string | null>(null);
  const [allPerps, setAllPerps] = useState(false);
  const [layer, setLayer] = useState<IncidentLayer>("points");
  const [selected, setSelected] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [formAt, setFormAt] = useState<{ lat: number; lng: number } | null | undefined>(undefined);
  const [limit, setLimit] = useState(25);

  // React Compiler memoisasi otomatis; turunan data cukup dihitung langsung.
  const all = q.data ?? [];
  const pb = periodBounds(period, today);
  const byMethod = all.filter((i) => method === "all" || i.method === method);
  const between = (list: SecurityIncidentDto[], from: string, to: string) => list.filter((i) => { const d = incidentDate(i); return d >= from && d <= to; });
  const inPeriod = between(byMethod, pb.from, pb.to);
  const inPrev = between(byMethod, pb.prevFrom, pb.prevTo);
  // Filter silang dari grafik/peta.
  const visible = inPeriod.filter((i) => (!month || incidentDate(i).startsWith(month)) && (!regency || i.regency === regency) && (!perp || perpetratorKey(i.perpetrator) === perp));

  // Seri bulanan: 12 bulan berakhir di bulan akhir periode, dibanding 12 bulan setahun sebelumnya.
  const endMonth = pb.to.slice(0, 7);
  const [ey, em] = endMonth.split("-").map(Number);
  const months = monthRange(em === 12 ? `${ey}-01` : `${ey - 1}-${String(em + 1).padStart(2, "0")}`, endMonth);
  const prevMonths = months.map((ym) => `${Number(ym.slice(0, 4)) - 1}${ym.slice(4)}`);
  const monthly = monthlyIncidents(byMethod, months);
  const monthlyPrev = monthlyIncidents(byMethod, prevMonths);
  const regions = byRegency(inPeriod.filter((i) => !month || incidentDate(i).startsWith(month)));
  // Dihitung tanpa filter pelaku supaya peringkat tetap bisa dibandingkan saat satu pelaku dipilih.
  const perpetrators = byPerpetrator(inPeriod.filter((i) => (!month || incidentDate(i).startsWith(month)) && (!regency || i.regency === regency)));
  const allPerpetrators = byPerpetrator(all);
  const perpName = allPerpetrators.find((p) => p.key === perp)?.perpetrator;

  const v = victimTotals(visible), vp = victimTotals(inPrev);
  const peak = peakDay(visible);
  const softCur = v.migrant + v.oap, softPrev = vp.migrant + vp.oap;
  const knownRegencies = [...new Set(all.map((i) => i.regency))].sort();
  const filtered = !!(month || regency || perp || method !== "all");

  if (q.isPending) return <div className="grid gap-gutter-lg"><Skeleton className="h-28" /><Skeleton className="h-[460px]" /><Skeleton className="h-72" /></div>;
  if (q.isError) return <EmptyState icon="cloud_off" title="Data aksi gangguan tidak dapat dimuat" description={q.error.message} />;

  const cmp = (cur: number, prev: number) => (pb.comparable && !month && !regency && !perp ? pctDelta(cur, prev) : undefined);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Toolbar */}
      <Toolbar label="Filter aksi gangguan">
        <SegmentedControl
          label="Periode"
          tone="red"
          value={period}
          onChange={(k) => { setPeriod(k); setMonth(null); }}
          options={[{ value: "12m", label: "12 bln" }, { value: "ytd", label: today.slice(0, 4) }, { value: "prev-year", label: String(Number(today.slice(0, 4)) - 1) }, { value: "all", label: "Semua" }]}
        />
        <select aria-label="Filter metode" value={method} onChange={(e) => setMethod(e.target.value as IncidentMethod | "all")} className={cn(inputCls, "h-9 w-full py-0 sm:w-auto")}>
          <option value="all">Semua metode</option>
          {INCIDENT_METHODS.map((k) => <option key={k} value={k}>{METHOD_META[k].label}</option>)}
        </select>
        <div role="group" aria-label="Tampilan peta" className="no-scrollbar flex max-w-full gap-1 overflow-x-auto">
          {([["points", "scatter_plot", "Titik"], ["heat", "blur_on", "Heatmap"], ["regency", "bubble_chart", "Per Kabupaten"]] as const).map(([k, icon, l]) => (
            <Button key={k} variant="tool" icon={icon} aria-pressed={layer === k} onClick={() => setLayer(k)} className="shrink-0 whitespace-nowrap">{l}</Button>
          ))}
        </div>
        {month && <FilterChip label={`Bulan ${monthLabel(month)}`} removeLabel="hapus filter bulan" onRemove={() => setMonth(null)} />}
        {regency && <FilterChip tone="amber" label={`Kab. ${regency}`} removeLabel="hapus filter kabupaten" onRemove={() => setRegency(null)} />}
        {perp && <FilterChip label={`Pelaku ${perpName ?? perp}`} removeLabel="hapus filter pelaku" onRemove={() => setPerp(null)} />}
        {canWrite && (
          <ToolbarActions>
            <Button variant="tool" icon="add_location_alt" aria-pressed={picking} onClick={() => setPicking((p) => !p)} className="justify-center">{picking ? "Batal tandai" : "Tandai di peta"}</Button>
            <Button variant="primary" icon="add" onClick={() => setFormAt(null)}> Catat Kejadian</Button>
          </ToolbarActions>
        )}
      </Toolbar>

      {/* KPI */}
      <section aria-label="Ringkasan" className="grid grid-cols-2 gap-gutter-md xl:grid-cols-5">
        <KpiCard className="col-span-2 sm:col-span-1 xl:col-span-1" title="Jumlah Aksi" icon="crisis_alert" hex="#ef4444" value={visible.length} delta={cmp(visible.length, inPrev.length)} goodWhenUp={false} note={pb.label} />
        {VICTIM_KINDS.map((k) => (
          <KpiCard key={k} title={VICTIM_META[k].label} icon={k === "security" ? "local_police" : k === "migrant" ? "luggage" : "diversity_3"} hex={VICTIM_META[k].hex} value={v[k]} delta={cmp(v[k], vp[k])} goodWhenUp={false} note="jiwa" />
        ))}
        <KpiCard className="col-span-2 sm:col-span-1" title="Lonjakan Harian" icon="bolt" hex="#f59e0b" value={peak?.count ?? null} suffix="aksi" note={peak ? dtf.format(new Date(`${peak.date}T12:00:00`)) : "—"} />
      </section>

      {/* Jumlah aksi per pelaku */}
      <Card
        label="Jumlah aksi per pelaku"
        title="Jumlah Aksi per Pelaku"
        subtitle={`${pb.label}${month ? ` · ${monthLabel(month)}` : ""}${regency ? ` · Kab. ${regency}` : ""} · klik pelaku untuk memfilter`}
        actions={<span className="shrink-0 font-mono text-mono-sm text-dark-on-surface-variant">{perpetrators.length} pelaku</span>}
      >
        {perpetrators.length === 0 ? <EmptyState icon="person_off" title="Tidak ada data" /> : (
          <>
            <ul className="grid gap-gutter-sm sm:grid-cols-2 xl:grid-cols-3">
              {perpetrators.slice(0, allPerps ? undefined : 9).map((p) => (
                <li key={p.key}>
                  <button type="button" aria-pressed={perp === p.key} onClick={() => setPerp((x) => (x === p.key ? null : p.key))}
                    className={cn("flex w-full items-center justify-between gap-gutter-sm rounded-xl border px-gutter-md py-gutter-sm text-left transition-colors", perp === p.key ? "border-red-400/60 bg-red-500/10" : "border-white/[0.07] bg-black/20 hover:bg-white/[0.04]")}>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-body-md text-dark-on-surface">{p.perpetrator}</span>
                      <span className="text-body-sm text-dark-on-surface-variant">{p.victims} korban</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end">
                      <span className="font-display text-[22px] font-semibold leading-none tabular-nums text-red-300">{p.count}</span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-dark-on-surface-variant">aksi</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {perpetrators.length > 9 && <Button onClick={() => setAllPerps((v) => !v)} className="self-center">{allPerps ? "Ringkas" : `Tampilkan semua (${perpetrators.length})`}</Button>}
          </>
        )}
      </Card>

      {/* Peta + wilayah */}
      <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-[1fr_360px]">
        <IncidentMap className="min-h-[360px] sm:min-h-[480px]" incidents={visible} layer={layer} selectedId={selected} onSelect={setSelected} picking={picking} onPick={(ll) => { setPicking(false); setFormAt(ll); }} />
        <Card label="Sebaran wilayah" className="gap-gutter-md" headerClassName="flex-nowrap" title="Sebaran Wilayah" subtitle="Jumlah aksi per kabupaten · klik untuk memfilter" actions={<span className="shrink-0 font-mono text-mono-sm text-dark-on-surface-variant">{regions.length} kab.</span>}>
          {regions.length === 0 ? <EmptyState icon="map" title="Tidak ada data" /> : (
            <RankedBars ariaLabel="Jumlah aksi per kabupaten" items={regions.slice(0, 10).map((r) => ({ label: r.regency, value: r.count, sub: `${r.victims} korban` }))} selected={regency} onPick={(l) => setRegency((r) => (r === l ? null : l))} />
          )}
          <TargetShift
            comparable={pb.comparable && !month && !regency && !perp}
            rows={[
              { label: "Hard target (aparat)", cur: v.security, prev: vp.security, hex: VICTIM_META.security.hex },
              { label: "Soft target (pendatang + OAP)", cur: softCur, prev: softPrev, hex: VICTIM_META.migrant.hex },
            ]}
          />
        </Card>
      </div>

      {/* Grafik waktu & korban */}
      <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-2">
        <Card
          label="Tren aksi per bulan"
          title="Tren Aksi per Bulan"
          subtitle="Klik bulan untuk memfilter peta & daftar"
          actions={<Legend items={[{ label: `${months[0].slice(0, 4) === endMonth.slice(0, 4) ? endMonth.slice(0, 4) : `${monthLabel(months[0])}–${monthLabel(endMonth)}`}`, hex: "#ef4444" }, { label: "Setahun sebelumnya", hex: "#94a3b8", dashed: true }]} />}
        >
          <TrendChart
            ariaLabel={`Jumlah aksi per bulan: ${monthly.map((m) => `${monthLabel(m.month)} ${m.count}`).join(", ")}`}
            labels={months.map((m) => monthLabel(m, months[0].slice(0, 4) !== endMonth.slice(0, 4)))}
            series={[
              { key: "prev", label: "Setahun sebelumnya", hex: "#94a3b8", values: monthlyPrev.map((m) => m.count), dashed: true },
              { key: "cur", label: "Jumlah aksi", hex: "#ef4444", values: monthly.map((m) => m.count) },
            ]}
            selected={month ? months.indexOf(month) : null}
            onPick={(i) => setMonth((m) => (m === months[i] ? null : months[i]))}
          />
        </Card>
        <Card
          label="Korban per bulan"
          title="Korban per Bulan"
          subtitle="Jumlah jiwa menurut kategori korban"
          actions={<Legend items={(["migrant", "oap", "security"] as const).map((k) => ({ label: VICTIM_META[k].short, hex: VICTIM_META[k].hex }))} />}
        >
          <StackedBars
            ariaLabel={`Korban per bulan: ${monthly.map((m) => `${monthLabel(m.month)} pendatang ${m.victims.migrant}, OAP ${m.victims.oap}, aparat ${m.victims.security}`).join("; ")}`}
            labels={months.map((m) => monthLabel(m, months[0].slice(0, 4) !== endMonth.slice(0, 4)))}
            stacks={(["migrant", "oap", "security"] as const).map((k) => ({ key: k, label: VICTIM_META[k].short, hex: VICTIM_META[k].hex, values: monthly.map((m) => m.victims[k]) }))}
            selected={month ? months.indexOf(month) : null}
            onPick={(i) => setMonth((m) => (m === months[i] ? null : months[i]))}
          />
        </Card>
      </div>

      {/* Daftar */}
      <section aria-label="Daftar aksi gangguan keamanan" className="surface flex flex-col">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-white/[0.06] px-gutter-lg py-gutter-md sm:px-gutter-xl">
          <h2 className="flex items-center gap-gutter-sm font-display text-[15px] font-semibold text-dark-on-surface">
            <Icon name="list_alt" className="text-[20px] text-red-300" />
            Daftar Aksi Gangguan Keamanan
          </h2>
          <span className="font-mono text-mono-sm text-dark-on-surface-variant">{visible.length} aksi · {nf.format(sumVictims(v))} korban{filtered ? " · terfilter" : ""}</span>
        </header>
        {visible.length === 0 ? <EmptyState icon="event_busy" title="Tidak ada aksi pada filter ini" className="py-gutter-xl" /> : (
          <div>
            <TableScroll minWidth={1000} label="Tabel aksi gangguan (geser untuk kolom lain)">
              <thead>
                <tr>
                  <th>Tanggal</th><th>Tempat</th><th>Pelaku</th><th>Metode</th>
                  <th className="text-right" style={{ color: VICTIM_META.migrant.hex }}>Pendatang</th>
                  <th className="text-right" style={{ color: VICTIM_META.oap.hex }}>OAP</th>
                  <th className="text-right" style={{ color: VICTIM_META.security.hex }}>Aparat</th>
                  <th>Tag</th>
                </tr>
              </thead>
              <tbody>
                {visible.slice(0, limit).map((i) => (
                  <tr key={i.id} aria-selected={i.id === selected} onClick={() => setSelected(i.id)} className={cn("cursor-pointer", i.id === selected && "bg-red-500/[0.08]")}>
                    <td className="whitespace-nowrap"><span className="font-mono text-mono-sm tabular-nums">{dtf.format(new Date(i.occurredAt))}</span><span className="block font-mono text-[10.5px] text-dark-on-surface-variant">{tf.format(new Date(i.occurredAt))} {zoneLabel(new Date(i.occurredAt))}</span></td>
                    <td><span className="text-dark-on-surface">{i.locationName}</span><span className="block text-body-sm text-dark-on-surface-variant">Kab. {i.regency} · {i.province}</span></td>
                    <td className="text-body-sm">{i.perpetrator}</td>
                    <td><span className="inline-flex items-center gap-1.5 text-body-sm"><span className="h-2 w-2 rounded-full" style={{ background: METHOD_META[i.method].hex }} aria-hidden="true" />{METHOD_META[i.method].label}</span></td>
                    {([i.victimsMigrant, i.victimsOap, i.victimsSecurity] as const).map((n, k) => <td key={k} className={cn("text-right font-mono tabular-nums", n ? "text-dark-on-surface" : "text-dark-outline")}>{n}</td>)}
                    <td><span className="flex flex-wrap gap-1"><SourceBadge source={i.source} /><ClassificationBadge level={i.classification} /></span></td>
                  </tr>
                ))}
              </tbody>
            </TableScroll>
            {visible.length > limit && (
              <div className="flex justify-center border-t border-white/[0.06] p-gutter-md">
                <Button onClick={() => setLimit((l) => l + 25)}>Tampilkan lebih banyak ({visible.length - limit} lagi)</Button>
              </div>
            )}
          </div>
        )}
      </section>

      <Modal open={formAt !== undefined} title="Catat Aksi Gangguan Keamanan" wide onClose={() => setFormAt(undefined)}>
        {formAt !== undefined && <IncidentForm front={front} clearance={clearance} position={formAt} regencies={knownRegencies} perpetrators={allPerpetrators.map((p) => p.perpetrator)} onDone={() => setFormAt(undefined)} />}
      </Modal>
    </div>
  );
}

/** Perbandingan korban hard target vs soft target (periode ini vs tahun lalu), dengan tooltip per batang. */
function TargetShift({ rows, comparable }: { rows: { label: string; cur: number; prev: number; hex: string }[]; comparable: boolean }) {
  const tt = useChartTooltip();
  const all = rows.reduce((a, r) => a + r.cur, 0);
  return (
    <ChartFrame tt={tt} className="mt-auto rounded-xl border border-white/10 bg-black/20 p-gutter-md">
      <h3 className="eyebrow mb-gutter-sm">Pergeseran Sasaran {comparable ? "· vs tahun lalu" : ""}</h3>
      {rows.map((r) => {
        const max = Math.max(1, r.cur, r.prev);
        const d = pctDelta(r.cur, r.prev);
        return (
          <div key={r.label} className="mb-gutter-sm last:mb-0">
            <div className="flex justify-between text-body-sm"><span className="text-dark-on-surface-variant">{r.label}</span><span className="font-mono tabular-nums text-dark-on-surface">{r.cur}{comparable && <span className="text-dark-on-surface-variant"> / {r.prev}</span>}</span></div>
            <div className="mt-1 flex flex-col gap-0.5">
              <span
                className="h-2 rounded-full"
                style={{ width: `${(r.cur / max) * 100}%`, background: r.hex }}
                {...tt.bind({ title: r.label, rows: [{ label: "Periode ini", value: nf.format(r.cur), hex: r.hex, strong: true }, { label: "Porsi korban", value: all ? `${Math.round((r.cur / all) * 100)}%` : "—" }], note: comparable && d !== null ? `${d > 0 ? "+" : ""}${d}% vs tahun lalu` : undefined }, `${r.label}-cur`)}
              />
              {comparable && (
                <span
                  className="h-1 rounded-full opacity-40"
                  style={{ width: `${(r.prev / max) * 100}%`, background: r.hex }}
                  {...tt.bind({ title: `${r.label} · tahun lalu`, rows: [{ label: "Periode pembanding", value: nf.format(r.prev), hex: r.hex, dashed: true }] }, `${r.label}-prev`)}
                />
              )}
            </div>
          </div>
        );
      })}
    </ChartFrame>
  );
}

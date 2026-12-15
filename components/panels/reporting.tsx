"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { btnPrimary, btnSecondary, Field, FormError, inputCls } from "@/components/forms/fields";
import { EmptyState } from "@/components/ui/empty-state";
import { Attachments } from "@/components/forms/attachments";
import { ClassificationBadge } from "@/components/shared/badges";
import { Modal } from "@/components/shared/modal";
import { DownloadLink } from "@/components/shared/download-link";
import { Skeleton } from "@/components/shared/skeleton";
import { apiPatch, apiPost } from "@/lib/client-api";
import { CLASSIFICATIONS, CLASSIFICATION_META, REPORT_STATUSES, REPORT_STATUS_META, clearanceNum, type Classification, type Front, type ReportDetailDto, type ReportStatus, type TeamCluster } from "@/lib/domain";
import { LapharBoard } from "@/components/panels/laphar";
import { useReport, useReports } from "@/lib/queries";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<ReportStatus, string> = {
  draft: "border-slate-400/25 bg-slate-500/10 text-slate-300",
  review: "border-amber-400/30 bg-amber-500/10 text-amber-200",
  approved: "border-emerald-400/30 bg-emerald-500/10 text-emerald-200",
  distributed: "border-cyan-300/40 bg-cyan-400/15 text-cyan-100 shadow-[0_0_14px_-4px_#22d3ee]",
};
const STATUS_HEX: Record<ReportStatus, string> = { draft: "#94a3b8", review: "#fbbf24", approved: "#34d399", distributed: "#22d3ee" };

function StatusChip({ status }: { status: ReportStatus }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-label text-label-sm", STATUS_STYLE[status])}>
      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">{REPORT_STATUS_META[status].icon}</span>
      {REPORT_STATUS_META[status].label}
    </span>
  );
}

/** Alur persetujuan Draft → Review → Approved → Distributed. */
function StatusStepper({ status }: { status: ReportStatus }) {
  const cur = REPORT_STATUSES.indexOf(status);
  return (
    <ol aria-label="Alur persetujuan" className="grid grid-cols-4">
      {REPORT_STATUSES.map((st, i) => {
        const done = i < cur, active = i === cur;
        return (
          <li key={st} aria-current={active ? "step" : undefined} className="relative flex flex-col items-center gap-gutter-xs text-center">
            {i > 0 && <span className={cn("absolute right-1/2 top-[18px] h-0.5 w-full -translate-y-1/2", i <= cur ? "bg-gradient-to-r from-cyan-400/70 to-cyan-300" : "bg-white/[0.08]")} aria-hidden="true" />}
            <span
              className={cn("relative z-10 flex h-9 w-9 items-center justify-center rounded-full border-2 transition-all", active ? "scale-110 bg-[#0a0f19]" : done ? "border-cyan-400 bg-cyan-400 text-[#04060c]" : "border-white/15 bg-[#0a0f19] text-dark-outline")}
              style={active ? { borderColor: STATUS_HEX[st], color: STATUS_HEX[st], boxShadow: `0 0 18px -2px ${STATUS_HEX[st]}` } : undefined}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{done ? "check" : REPORT_STATUS_META[st].icon}</span>
            </span>
            <span className={cn("font-label text-label-sm", active ? "text-dark-on-surface" : done ? "text-dark-primary" : "text-dark-outline")}>{REPORT_STATUS_META[st].label}</span>
          </li>
        );
      })}
    </ol>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

function NewReportForm({ front, clearance, onDone }: { front: Front; clearance: Classification; onDone: (id?: string) => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const allowed = CLASSIFICATIONS.filter((c) => clearanceNum(c) <= clearanceNum(clearance));
  const m = useMutation({
    mutationFn: (fd: FormData) => apiPost<{ id: string }>("/api/reports", { front, reportDate: fd.get("reportDate"), classification: fd.get("classification") }),
    onSuccess: async ({ id }) => {
      await qc.invalidateQueries({ queryKey: ["reports"] });
      onDone(id);
    },
    onError: (e: Error) => setError(e.message),
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); setError(null); m.mutate(new FormData(e.currentTarget)); }} className="flex flex-col gap-gutter-md">
      <p className="flex gap-gutter-sm rounded-lg border border-cyan-300/15 bg-cyan-400/[0.06] p-gutter-sm text-body-sm text-cyan-100/80"><span className="material-symbols-outlined text-[18px] text-dark-primary" aria-hidden="true">auto_awesome</span>Draft diisi otomatis dengan highlight intel 24 jam terakhir pada front ini (sesuai akses Anda).</p>
      <Field label="Tanggal Laporan"><input type="date" name="reportDate" required defaultValue={today()} className={inputCls} /></Field>
      <Field label="Klasifikasi">
        <select name="classification" defaultValue={allowed.includes("terbatas") ? "terbatas" : allowed[0]} className={inputCls}>
          {allowed.map((c) => <option key={c} value={c}>{CLASSIFICATION_META[c].label} ({CLASSIFICATION_META[c].level})</option>)}
        </select>
      </Field>
      <FormError message={error} />
      <div className="flex justify-end gap-gutter-sm">
        <button type="button" onClick={() => onDone()} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}>{m.isPending ? "Membuat…" : "Buat Draft"}</button>
      </div>
    </form>
  );
}

function ReportEditor({ report, canWrite, canApprove }: { report: ReportDetailDto; canWrite: boolean; canApprove: boolean }) {
  const qc = useQueryClient();
  const [content, setContent] = useState(report.content);
  const [summary, setSummary] = useState(report.summary ?? "");
  const [error, setError] = useState<string | null>(null);
  const editable = canWrite && report.status === "draft";
  const dirty = content !== report.content || summary !== (report.summary ?? "");

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["reports"] });
    await qc.invalidateQueries({ queryKey: ["report", report.id] });
    await qc.invalidateQueries({ queryKey: ["intel"] });
  };
  const save = useMutation({
    mutationFn: () => apiPatch(`/api/reports/${report.id}`, { content, summary: summary.trim() || null }),
    onSuccess: refresh,
    onError: (e: Error) => setError(e.message),
  });
  const go = useMutation({
    mutationFn: async (to: ReportStatus) => {
      if (dirty && editable) await apiPatch(`/api/reports/${report.id}`, { content, summary: summary.trim() || null });
      return apiPost(`/api/reports/${report.id}/transition`, { to });
    },
    onSuccess: refresh,
    onError: (e: Error) => setError(e.message),
  });
  const busy = save.isPending || go.isPending;

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-sm">
          <span className="eyebrow">Laporan Harian · {report.front.toUpperCase()} · v{Math.max(1, ...report.versions.map((v) => v.version))}</span>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h2 className="font-display text-[26px] font-semibold text-dark-on-surface">{new Date(`${report.reportDate}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
            <StatusChip status={report.status} />
            <ClassificationBadge level={report.classification} />
          </div>
        </div>
        <DownloadLink href={`/api/reports/${report.id}/pdf`} className={btnSecondary}>
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">picture_as_pdf</span> Ekspor PDF
        </DownloadLink>
      </header>

      <div className="rounded-xl border border-white/[0.07] bg-black/20 px-gutter-lg py-gutter-md">
        <StatusStepper status={report.status} />
      </div>

      <Field label="Ringkasan">
        <textarea value={summary} onChange={(e) => setSummary(e.target.value)} readOnly={!editable} rows={2} maxLength={4000} className={cn(inputCls, !editable && "opacity-80")} />
      </Field>
      <Field label="Isi Laporan" hint={editable ? undefined : "Hanya laporan Draft yang dapat disunting."}>
        <textarea value={content} onChange={(e) => setContent(e.target.value)} readOnly={!editable} rows={14} maxLength={50000} className={cn(inputCls, "font-mono text-mono-sm", !editable && "opacity-80")} />
      </Field>
      <FormError message={error} />

      <div className="sticky bottom-0 -mx-gutter-xl flex flex-wrap items-center gap-gutter-sm border-t border-white/[0.06] bg-[#0a0f19]/90 px-gutter-xl py-gutter-md backdrop-blur">
        <span className="mr-auto font-mono text-[11px] text-dark-on-surface-variant">{editable ? (dirty ? "● Perubahan belum disimpan" : "Tersimpan") : "Hanya baca"}</span>
        {editable && <button type="button" disabled={busy || !dirty} onClick={() => { setError(null); save.mutate(); }} className={btnSecondary}>{save.isPending ? "Menyimpan…" : "Simpan Draft"}</button>}
        {canWrite && report.status === "draft" && <button type="button" disabled={busy} onClick={() => { setError(null); go.mutate("review"); }} className={btnPrimary}>Ajukan Review</button>}
        {canApprove && report.status === "review" && (
          <>
            <button type="button" disabled={busy} onClick={() => { setError(null); go.mutate("approved"); }} className={btnPrimary}>Setujui</button>
            <button type="button" disabled={busy} onClick={() => { setError(null); go.mutate("draft"); }} className={btnSecondary}>Kembalikan ke Draft</button>
          </>
        )}
        {canApprove && report.status === "approved" && <button type="button" disabled={busy} onClick={() => { setError(null); go.mutate("distributed"); }} className={btnPrimary}>Distribusikan</button>}
      </div>

      <Attachments resourceType="daily_reports" resourceId={report.id} front={report.front} classification={report.classification} canWrite={canWrite && report.status === "draft"} />

      <section aria-label="Riwayat versi" className="flex flex-col gap-gutter-sm">
        <h3 className="eyebrow">Riwayat Versi</h3>
        <ol className="flex flex-col gap-1.5">
          {report.versions.map((v) => (
            <li key={v.version} className="grid grid-cols-[60px_1fr_auto] items-center gap-gutter-md rounded-xl border border-white/[0.07] bg-white/[0.02] px-gutter-md py-gutter-sm">
              <span className="font-mono text-mono-sm tabular-nums text-dark-on-surface">v{v.version}</span>
              <StatusChip status={v.status} />
              <time className="font-mono text-mono-sm text-dark-on-surface-variant">{new Date(v.createdAt).toLocaleString("id-ID")}</time>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

type ReportTab = "daily" | "laphar";
const TABS: { id: ReportTab; label: string; icon: string }[] = [
  { id: "daily", label: "Laporan Harian", icon: "description" },
  { id: "laphar", label: "Butir Laphar & KPI", icon: "table_rows" },
];

export function Reporting({ front, clearance, canWrite, canApprove, teamCluster }: { front: Front; clearance: Classification; canWrite: boolean; canApprove: boolean; teamCluster: TeamCluster | null }) {
  const [tab, setTab] = useState<ReportTab>("daily");
  return (
    <div className="flex flex-col gap-gutter-lg">
      <div role="tablist" aria-label="Jenis pelaporan" className="flex w-fit gap-1 rounded-xl border border-white/10 bg-black/25 p-1">
        {TABS.map((t) => (
          <button key={t.id} id={`tab-${t.id}`} role="tab" type="button" aria-selected={tab === t.id} aria-controls={`tabpanel-${t.id}`} onClick={() => setTab(t.id)}
            className={cn("inline-flex items-center gap-gutter-xs rounded-lg px-gutter-lg py-2 font-label text-label-lg transition-colors", tab === t.id ? "bg-gradient-to-b from-cyan-400/20 to-cyan-400/5 text-cyan-100 shadow-[inset_0_0_0_1px_rgba(103,232,249,0.3)]" : "text-dark-on-surface-variant hover:text-dark-on-surface")}>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{t.icon}</span>{t.label}
          </button>
        ))}
      </div>
      <div id={`tabpanel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "daily" ? <DailyReports front={front} clearance={clearance} canWrite={canWrite} canApprove={canApprove} />
          : <LapharBoard front={front} clearance={clearance} canWrite={canWrite} canApprove={canApprove} defaultCluster={teamCluster} />}
      </div>
    </div>
  );
}

function DailyReports({ front, clearance, canWrite, canApprove }: { front: Front; clearance: Classification; canWrite: boolean; canApprove: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const list = useReports(front);
  const activeId = selected ?? list.data?.[0]?.id ?? null;
  const detail = useReport(activeId);

  return (
    <div className="grid gap-gutter-lg lg:grid-cols-[300px_1fr]">
      <section aria-label="Daftar laporan" className="surface flex flex-col gap-gutter-md self-start p-gutter-md">
        {canWrite && (
          <button type="button" onClick={() => setCreating(true)} className={btnPrimary}>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">note_add</span> Laporan Baru
          </button>
        )}
        {list.isPending ? <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14" />)}</div> : list.isError ? <p role="alert" className="text-body-sm text-red-300">{list.error.message}</p> : list.data.length === 0 ? (
          <EmptyState icon="description" title="Belum ada laporan" className="py-gutter-xl" />
        ) : (
          <ul className="flex flex-col gap-1">
            {list.data.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setSelected(r.id)} aria-current={r.id === activeId ? "true" : undefined}
                  className={cn("relative flex w-full items-center gap-gutter-md rounded-xl border px-gutter-sm py-gutter-sm text-left transition-all", r.id === activeId ? "border-cyan-300/30 bg-gradient-to-r from-cyan-400/[0.12] to-transparent" : "border-transparent hover:bg-white/[0.04]")}>
                  <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg border border-white/10 bg-black/30 leading-none" aria-hidden="true">
                    <span className="font-display text-[17px] font-semibold text-dark-on-surface">{r.reportDate.slice(8, 10)}</span>
                    <span className="font-mono text-[9px] uppercase text-dark-on-surface-variant">{new Date(`${r.reportDate}T00:00:00`).toLocaleDateString("id-ID", { month: "short" })}</span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-mono text-mono-sm tabular-nums text-dark-on-surface">{r.reportDate}</span>
                    <span className="h-1 overflow-hidden rounded-full bg-white/[0.06]"><span className="block h-full rounded-full" style={{ width: `${((REPORT_STATUSES.indexOf(r.status) + 1) / 4) * 100}%`, background: STATUS_HEX[r.status] }} /></span>
                  </span>
                  <StatusChip status={r.status} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Detail laporan" aria-live="polite" className="surface hud px-gutter-xl pt-gutter-xl">
        {!activeId ? <EmptyState icon="description" title="Pilih atau buat laporan" />
          : detail.isPending ? <Skeleton className="mb-gutter-xl h-96" />
          : detail.isError || !detail.data ? <EmptyState icon="error" title="Laporan tidak dapat dimuat" />
          : <ReportEditor key={`${detail.data.id}:${detail.data.updatedAt}:${detail.data.status}`} report={detail.data} canWrite={canWrite} canApprove={canApprove} />}
      </section>

      <Modal open={creating} title="Laporan Harian Baru" onClose={() => setCreating(false)}>
        <NewReportForm front={front} clearance={clearance} onDone={(id) => { setCreating(false); if (id) setSelected(id); }} />
      </Modal>
    </div>
  );
}

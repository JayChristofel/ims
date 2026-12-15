"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { btnPrimary, btnSecondary, Field, FormError, inputCls } from "@/components/forms/fields";
import { Attachments } from "@/components/forms/attachments";
import { ClassificationBadge } from "@/components/shared/badges";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { apiPatch, apiPost } from "@/lib/client-api";
import { CLASSIFICATIONS, CLASSIFICATION_META, REPORT_STATUS_META, clearanceNum, type Classification, type Front, type ReportDetailDto, type ReportStatus } from "@/lib/domain";
import { useReport, useReports } from "@/lib/queries";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<ReportStatus, string> = {
  draft: "bg-dark-surface-container-high text-dark-on-surface-variant",
  review: "bg-dark-clandestine-container text-dark-on-clandestine-container",
  approved: "bg-dark-secondary-container text-dark-on-secondary-container",
  distributed: "bg-dark-primary text-dark-on-primary",
};

function StatusChip({ status }: { status: ReportStatus }) {
  return (
    <span className={cn("inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs font-label text-label-sm", STATUS_STYLE[status])}>
      <span className="material-symbols-outlined text-body-md" aria-hidden="true">{REPORT_STATUS_META[status].icon}</span>
      {REPORT_STATUS_META[status].label}
    </span>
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
      <p className="text-body-sm text-dark-on-surface-variant">Draft diisi otomatis dengan highlight intel 24 jam terakhir pada front ini (sesuai akses Anda).</p>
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
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-dark-on-surface">Laporan {report.reportDate}</h2>
          <StatusChip status={report.status} />
          <ClassificationBadge level={report.classification} />
        </div>
        <a href={`/api/reports/${report.id}/pdf`} className={btnSecondary}>
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">picture_as_pdf</span> Ekspor PDF
        </a>
      </header>

      <Field label="Ringkasan">
        <textarea value={summary} onChange={(e) => setSummary(e.target.value)} readOnly={!editable} rows={2} maxLength={4000} className={cn(inputCls, !editable && "opacity-80")} />
      </Field>
      <Field label="Isi Laporan" hint={editable ? undefined : "Hanya laporan Draft yang dapat disunting."}>
        <textarea value={content} onChange={(e) => setContent(e.target.value)} readOnly={!editable} rows={14} maxLength={50000} className={cn(inputCls, "font-mono text-mono-sm", !editable && "opacity-80")} />
      </Field>
      <FormError message={error} />

      <div className="flex flex-wrap gap-gutter-sm">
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
        <h3 className="font-label text-label-lg uppercase text-dark-on-surface-variant">Riwayat Versi</h3>
        <ol className="flex flex-col gap-gutter-xs">
          {report.versions.map((v) => (
            <li key={v.version} className="flex items-center justify-between rounded border border-dark-outline-variant bg-dark-surface-container-low px-gutter-md py-gutter-sm">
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

export function Reporting({ front, clearance, canWrite, canApprove }: { front: Front; clearance: Classification; canWrite: boolean; canApprove: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const list = useReports(front);
  const activeId = selected ?? list.data?.[0]?.id ?? null;
  const detail = useReport(activeId);

  return (
    <div className="grid gap-gutter-lg lg:grid-cols-[300px_1fr]">
      <section aria-label="Daftar laporan" className="flex flex-col gap-gutter-md">
        {canWrite && (
          <button type="button" onClick={() => setCreating(true)} className={btnPrimary}>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">note_add</span> Laporan Baru
          </button>
        )}
        {list.isPending ? <Skeleton className="h-48" /> : list.isError ? <p role="alert" className="text-body-sm text-dark-error">{list.error.message}</p> : list.data.length === 0 ? (
          <p className="text-body-sm text-dark-on-surface-variant">Belum ada laporan.</p>
        ) : (
          <ul className="flex flex-col gap-gutter-xs">
            {list.data.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setSelected(r.id)} aria-current={r.id === activeId ? "true" : undefined}
                  className={cn("flex w-full items-center justify-between gap-gutter-sm rounded border px-gutter-md py-gutter-sm text-left transition-colors", r.id === activeId ? "border-dark-primary bg-dark-surface-container-high" : "border-dark-outline-variant bg-dark-surface-container hover:bg-dark-surface-container-high")}>
                  <span className="font-mono text-mono-sm tabular-nums text-dark-on-surface">{r.reportDate}</span>
                  <StatusChip status={r.status} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Detail laporan" aria-live="polite" className="rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-xl">
        {!activeId ? <p className="text-body-md text-dark-on-surface-variant">Pilih atau buat laporan.</p>
          : detail.isPending ? <Skeleton className="h-96" />
          : detail.isError || !detail.data ? <p role="alert" className="text-body-sm text-dark-error">Laporan tidak dapat dimuat.</p>
          : <ReportEditor key={`${detail.data.id}:${detail.data.updatedAt}:${detail.data.status}`} report={detail.data} canWrite={canWrite} canApprove={canApprove} />}
      </section>

      <Modal open={creating} title="Laporan Harian Baru" onClose={() => setCreating(false)}>
        <NewReportForm front={front} clearance={clearance} onDone={(id) => { setCreating(false); if (id) setSelected(id); }} />
      </Modal>
    </div>
  );
}

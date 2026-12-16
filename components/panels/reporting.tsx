"use client";

import { MediaField } from "@/components/forms/media-field";
import { uploadAttachment } from "@/lib/upload";
import { toast } from "@/stores/toast-store";
import { opsDate } from "@/lib/metrics";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { btnPrimary, btnSecondary, Field, FormError, inputCls, FormActions } from "@/components/forms/fields";
import { EmptyState } from "@/components/ui/empty-state";
import { Attachments } from "@/components/forms/attachments";
import { ClassificationBadge } from "@/components/shared/badges";
import { Modal } from "@/components/shared/modal";
import { DownloadLink } from "@/components/shared/download-link";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import { useRevealOnMobile } from "@/lib/hooks/use-reveal-on-mobile";
import { Skeleton } from "@/components/shared/skeleton";
import { apiPatch, apiPost } from "@/lib/client-api";
import { CLASSIFICATIONS, CLASSIFICATION_META, REPORT_STATUSES, REPORT_STATUS_META, clearanceNum, type Classification, type Front, type ReportDetailDto, type ReportStatus, type TeamCluster } from "@/lib/domain";
import { LapharBoard } from "@/components/panels/laphar";
import { useReport, useReports } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";
import { REPORT_STATUS_HEX, ReportStatusChip } from "@/components/shared/badges";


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
              style={active ? { borderColor: REPORT_STATUS_HEX[st], color: REPORT_STATUS_HEX[st], boxShadow: `0 0 18px -2px ${REPORT_STATUS_HEX[st]}` } : undefined}
            >
              <Icon name={done ? "check" : REPORT_STATUS_META[st].icon} className="text-[18px]" />
            </span>
            <span className={cn("max-w-full break-words font-label text-[10.5px] leading-tight sm:text-label-sm", active ? "text-dark-on-surface" : done ? "text-dark-primary" : "text-dark-outline")}>{REPORT_STATUS_META[st].label}</span>
          </li>
        );
      })}
    </ol>
  );
}

const today = () => opsDate(new Date());

function NewReportForm({ front, clearance, onDone }: { front: Front; clearance: Classification; onDone: (id?: string) => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const allowed = CLASSIFICATIONS.filter((c) => clearanceNum(c) <= clearanceNum(clearance));
  const [media, setMedia] = useState<File[]>([]);
  const m = useMutation({
    meta: { success: "Laporan dibuat." },
    mutationFn: async (fd: FormData) => {
      const classification = fd.get("classification") as Classification;
      const created = await apiPost<{ id: string }>("/api/reports", { front, reportDate: fd.get("reportDate"), classification });
      // Laporan sudah jadi: kegagalan unggah tidak boleh membuat pengguna mengirim form (dan laporan) dua kali.
      for (const file of media) {
        await uploadAttachment(file, { resourceType: "daily_reports", resourceId: created.id, front, classification }).catch((e: Error) => toast("error", e.message));
      }
      return created;
    },
    onSuccess: async ({ id }) => {
      await qc.invalidateQueries({ queryKey: ["reports"] });
      onDone(id);
    },
    onError: (e: Error) => setError(e.message),
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); setError(null); m.mutate(new FormData(e.currentTarget)); }} className="flex flex-col gap-gutter-md">
      <p className="flex gap-gutter-sm rounded-lg border border-cyan-300/15 bg-cyan-400/[0.06] p-gutter-sm text-body-sm text-cyan-100/80"><Icon name="auto_awesome" className="text-[18px] text-dark-primary" />Draft diisi otomatis dengan highlight intel 24 jam terakhir pada front ini (sesuai akses Anda).</p>
      <Field label="Tanggal Laporan"><input type="date" name="reportDate" required defaultValue={today()} className={inputCls} /></Field>
      <Field label="Klasifikasi">
        <select name="classification" defaultValue={allowed.includes("terbatas") ? "terbatas" : allowed[0]} className={inputCls}>
          {allowed.map((c) => <option key={c} value={c}>{CLASSIFICATION_META[c].label} ({CLASSIFICATION_META[c].level})</option>)}
        </select>
      </Field>
      <MediaField files={media} onChange={setMedia} />
      <FormError message={error} />
      <FormActions>
        <button type="button" onClick={() => onDone()} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}>{m.isPending ? "Membuat…" : "Buat Draft"}</button>
      </FormActions>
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
    meta: { success: "Laporan disimpan." },
    mutationFn: () => apiPatch(`/api/reports/${report.id}`, { content, summary: summary.trim() || null }),
    onSuccess: refresh,
    onError: (e: Error) => setError(e.message),
  });
  const go = useMutation({
    meta: { success: (to) => `Status laporan: ${REPORT_STATUS_META[to as ReportStatus].label}.` },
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
            <h2 className="font-display text-[21px] font-semibold text-dark-on-surface sm:text-[26px]">{new Date(`${report.reportDate}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
            <ReportStatusChip status={report.status} />
            <ClassificationBadge level={report.classification} />
          </div>
        </div>
        <DownloadLink href={`/api/reports/${report.id}/pdf`} className={btnSecondary}>
          <Icon name="picture_as_pdf" className="text-[18px]" /> Ekspor PDF
        </DownloadLink>
      </header>

      <div className="rounded-xl border border-white/[0.07] bg-black/20 px-gutter-sm py-gutter-md sm:px-gutter-lg">
        <StatusStepper status={report.status} />
      </div>

      <Field label="Ringkasan">
        <textarea value={summary} onChange={(e) => setSummary(e.target.value)} readOnly={!editable} rows={2} maxLength={4000} className={cn(inputCls, !editable && "opacity-80")} />
      </Field>
      <Field label="Isi Laporan" hint={editable ? undefined : "Hanya laporan Draft yang dapat disunting."}>
        <textarea value={content} onChange={(e) => setContent(e.target.value)} readOnly={!editable} rows={14} maxLength={50000} className={cn(inputCls, "font-mono text-mono-sm", !editable && "opacity-80")} />
      </Field>
      <FormError message={error} />

      <div className="sticky bottom-0 -mx-gutter-lg flex flex-wrap items-center gap-gutter-sm border-t border-white/[0.06] bg-[#0a0f19]/90 px-gutter-lg py-gutter-md backdrop-blur sm:-mx-gutter-xl sm:px-gutter-xl [&>button]:flex-1 sm:[&>button]:flex-none">
        <span className="mr-auto w-full font-mono text-[11px] text-dark-on-surface-variant sm:w-auto">{editable ? (dirty ? "● Perubahan belum disimpan" : "Tersimpan") : "Hanya baca"}</span>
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

      <Attachments resourceType="daily_reports" resourceId={report.id} front={report.front} classification={report.classification} canWrite={canWrite && report.status === "draft"} media />

      <section aria-label="Riwayat versi" className="flex flex-col gap-gutter-sm">
        <h3 className="eyebrow">Riwayat Versi</h3>
        <ol className="flex flex-col gap-1.5">
          {report.versions.map((v) => (
            <li key={v.version} className="grid grid-cols-[40px_1fr_auto] items-center gap-gutter-sm rounded-xl sm:grid-cols-[60px_1fr_auto] sm:gap-gutter-md border border-white/[0.07] bg-white/[0.02] px-gutter-md py-gutter-sm">
              <span className="font-mono text-mono-sm tabular-nums text-dark-on-surface">v{v.version}</span>
              <ReportStatusChip status={v.status} />
              <time className="font-mono text-mono-sm text-dark-on-surface-variant">{new Date(v.createdAt).toLocaleString("id-ID")}</time>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

type ReportTab = "daily" | "laphar";
const TABS: TabItem<ReportTab>[] = [
  { id: "daily", label: "Laporan Harian", icon: "description" },
  { id: "laphar", label: "Butir Laporan Harian & KPI", icon: "table_rows" },
];

export function Reporting({ front, clearance, canWrite, canApprove, teamCluster }: { front: Front; clearance: Classification; canWrite: boolean; canApprove: boolean; teamCluster: TeamCluster | null }) {
  const [tab, setTab] = useState<ReportTab>("daily");
  return (
    <div className="flex flex-col gap-gutter-lg">
      <Tabs label="Jenis pelaporan" tabs={TABS} value={tab} onChange={setTab} />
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
  const { ref: detailRef, reveal } = useRevealOnMobile();
  const pick = (id: string) => {
    setSelected(id);
    reveal();
  };

  return (
    <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-[300px_1fr]">
      <section aria-label="Daftar laporan" className="surface flex flex-col gap-gutter-md self-start p-gutter-md">
        {canWrite && (
          <button type="button" onClick={() => setCreating(true)} className={btnPrimary}>
            <Icon name="note_add" className="text-[18px]" /> Laporan Baru
          </button>
        )}
        {list.isPending ? <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14" />)}</div> : list.isError ? <p role="alert" className="text-body-sm text-red-300">{list.error.message}</p> : list.data.length === 0 ? (
          <EmptyState icon="description" title="Belum ada laporan" className="py-gutter-xl" />
        ) : (
          <ul className="flex flex-col gap-1">
            {list.data.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => pick(r.id)} aria-current={r.id === activeId ? "true" : undefined}
                  className={cn("relative flex w-full items-center gap-gutter-md rounded-xl border px-gutter-sm py-gutter-sm text-left transition-all", r.id === activeId ? "border-cyan-300/30 bg-gradient-to-r from-cyan-400/[0.12] to-transparent" : "border-transparent hover:bg-white/[0.04]")}>
                  <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg border border-white/10 bg-black/30 leading-none" aria-hidden="true">
                    <span className="font-display text-[17px] font-semibold text-dark-on-surface">{r.reportDate.slice(8, 10)}</span>
                    <span className="font-mono text-[9px] uppercase text-dark-on-surface-variant">{new Date(`${r.reportDate}T00:00:00`).toLocaleDateString("id-ID", { month: "short" })}</span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-mono text-mono-sm tabular-nums text-dark-on-surface">{r.reportDate}</span>
                    <span className="h-1 overflow-hidden rounded-full bg-white/[0.06]"><span className="block h-full rounded-full" style={{ width: `${((REPORT_STATUSES.indexOf(r.status) + 1) / 4) * 100}%`, background: REPORT_STATUS_HEX[r.status] }} /></span>
                  </span>
                  <ReportStatusChip status={r.status} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section ref={detailRef} aria-label="Detail laporan" aria-live="polite" className="surface hud min-w-0 scroll-mt-20 px-gutter-lg pt-gutter-lg sm:px-gutter-xl sm:pt-gutter-xl">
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

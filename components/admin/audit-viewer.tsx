"use client";

import { useState } from "react";
import { inputCls, btnSecondary } from "@/components/forms/fields";
import { DownloadLink } from "@/components/shared/download-link";
import { Skeleton } from "@/components/shared/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { AUDIT_ACTIONS, type AuditActionName } from "@/lib/domain";
import { useAudit } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";

const ACTION_STYLE: Record<AuditActionName, string> = {
  CREATE: "border-emerald-400/30 bg-emerald-500/10 text-emerald-200",
  READ: "border-slate-400/20 bg-slate-500/10 text-slate-300",
  UPDATE: "border-sky-400/30 bg-sky-500/10 text-sky-200",
  DELETE: "border-red-400/30 bg-red-500/10 text-red-200",
  EXPORT: "border-amber-400/30 bg-amber-500/10 text-amber-200",
  LOGIN: "border-violet-400/30 bg-violet-500/10 text-violet-200",
  LOGOUT: "border-violet-400/20 bg-violet-500/5 text-violet-300",
};

export function AuditViewer() {
  const [action, setAction] = useState<AuditActionName | "">("");
  const [q, setQ] = useState("");
  const audit = useAudit({ action, q });
  const rows = audit.data?.pages.flatMap((p) => p.rows) ?? [];
  const exportQs = new URLSearchParams();
  if (action) exportQs.set("action", action);
  if (q.trim()) exportQs.set("q", q.trim());

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="surface flex flex-wrap items-end gap-gutter-md p-gutter-md">
        <label className="flex w-full flex-col gap-gutter-xs sm:w-auto">
          <span className="eyebrow">Aksi</span>
          <select value={action} onChange={(e) => setAction(e.target.value as AuditActionName | "")} className={inputCls}>
            <option value="">Semua aksi</option>
            {AUDIT_ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <label className="flex w-full flex-col gap-gutter-xs sm:w-auto sm:min-w-60">
          <span className="eyebrow">Pengguna</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={100} placeholder="Nama pengguna…" className={inputCls} />
        </label>
        <DownloadLink href={`/api/admin/audit/export?${exportQs}`} className={cn(btnSecondary, "w-full sm:ml-auto sm:w-auto")}>
          <Icon name="download" className="text-[18px]" /> Ekspor CSV
        </DownloadLink>
      </div>

      {audit.isPending ? <Skeleton className="h-72" /> : audit.isError ? (
        <p role="alert" className="text-body-sm text-red-300">{audit.error.message}</p>
      ) : (
        <div className="surface overflow-x-auto">
          <table className="data-table min-w-[760px]">
            <caption className="sr-only">Log audit aktivitas pengguna, terbaru di atas</caption>
            <thead>
              <tr>
                {["Waktu", "Pengguna", "Aksi", "Sumber Daya", "ID", "IP"].map((h) => <th key={h} scope="col">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={6}><EmptyState icon="receipt_long" title="Tidak ada catatan" description="Ubah filter aksi atau pengguna." /></td></tr>}
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap font-mono !text-[11.5px] tabular-nums">{new Date(r.createdAt).toLocaleString("id-ID")}</td>
                  <td>{r.userName ?? "—"}</td>
                  <td><span className={cn("inline-flex h-[18px] items-center rounded-full border px-1.5 font-mono text-[10px] leading-none tracking-wider", ACTION_STYLE[r.action])}>{r.action}</span></td>
                  <td className="font-mono !text-[11.5px]">{r.resourceType}</td>
                  <td className="font-mono !text-[11.5px] !text-dark-on-surface-variant">{r.resourceId?.slice(0, 8) ?? "—"}</td>
                  <td className="font-mono !text-[11.5px] !text-dark-on-surface-variant">{r.ipAddress ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {audit.hasNextPage && (
        <button type="button" onClick={() => audit.fetchNextPage()} disabled={audit.isFetchingNextPage} className={cn(btnSecondary, "self-start")}>
          {audit.isFetchingNextPage ? "Memuat…" : "Muat lebih banyak"}
        </button>
      )}
    </div>
  );
}

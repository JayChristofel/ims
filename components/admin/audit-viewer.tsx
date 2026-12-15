"use client";

import { useState } from "react";
import { inputCls, btnSecondary } from "@/components/forms/fields";
import { Skeleton } from "@/components/shared/skeleton";
import { AUDIT_ACTIONS, type AuditActionName } from "@/lib/domain";
import { useAudit } from "@/lib/queries";
import { cn } from "@/lib/utils";

const ACTION_STYLE: Record<AuditActionName, string> = {
  CREATE: "text-dark-primary", READ: "text-dark-on-surface-variant", UPDATE: "text-dark-tertiary",
  DELETE: "text-dark-error", EXPORT: "text-dark-tertiary", LOGIN: "text-dark-secondary", LOGOUT: "text-dark-secondary",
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
      <div className="flex flex-wrap items-end gap-gutter-md">
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-dark-on-surface-variant">Aksi</span>
          <select value={action} onChange={(e) => setAction(e.target.value as AuditActionName | "")} className={inputCls}>
            <option value="">Semua aksi</option>
            {AUDIT_ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <label className="flex min-w-60 flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-dark-on-surface-variant">Pengguna</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={100} placeholder="Nama pengguna…" className={inputCls} />
        </label>
        <a href={`/api/admin/audit/export?${exportQs}`} className={btnSecondary}>
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">download</span> Ekspor CSV
        </a>
      </div>

      {audit.isPending ? <Skeleton className="h-72" /> : audit.isError ? (
        <p role="alert" className="text-body-sm text-dark-error">{audit.error.message}</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-dark-outline-variant">
          <table className="w-full min-w-[720px] text-left">
            <caption className="sr-only">Log audit aktivitas pengguna, terbaru di atas</caption>
            <thead className="bg-dark-surface-container-high">
              <tr className="font-label text-label-sm uppercase text-dark-on-surface-variant">
                {["Waktu", "Pengguna", "Aksi", "Sumber Daya", "ID", "IP"].map((h) => <th key={h} scope="col" className="px-gutter-md py-gutter-sm">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={6} className="px-gutter-md py-gutter-lg text-body-sm text-dark-on-surface-variant">Tidak ada catatan.</td></tr>}
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-dark-outline-variant bg-dark-surface-container">
                  <td className="whitespace-nowrap px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums text-dark-on-surface">{new Date(r.createdAt).toLocaleString("id-ID")}</td>
                  <td className="px-gutter-md py-gutter-sm text-body-sm text-dark-on-surface">{r.userName ?? "—"}</td>
                  <td className={cn("px-gutter-md py-gutter-sm font-mono text-mono-sm", ACTION_STYLE[r.action])}>{r.action}</td>
                  <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-dark-on-surface">{r.resourceType}</td>
                  <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-dark-on-surface-variant">{r.resourceId?.slice(0, 8) ?? "—"}</td>
                  <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-dark-on-surface-variant">{r.ipAddress ?? "—"}</td>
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

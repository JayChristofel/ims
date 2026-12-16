"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { apiDelete } from "@/lib/client-api";
import { mockWrite, UI_MODE } from "@/lib/mock-api";
import { useAttachments } from "@/lib/queries";
import type { Classification, Front } from "@/lib/domain";
import { btnSecondary, FormError } from "./fields";
import { Icon } from "@/components/ui/icon";

const fmt = (n: number | null) => (n === null ? "" : n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Lampiran terenkripsi (AES-256-GCM di server). Unggah/unduh selalu lewat API ber-RLS. */
export function Attachments({ resourceType, resourceId, front, classification, canWrite }: { resourceType: "daily_reports" | "entity_profiles"; resourceId: string; front: Front; classification: Classification; canWrite: boolean }) {
  const qc = useQueryClient();
  const q = useAttachments(resourceType, resourceId);
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = useMutation({
    meta: { success: "Lampiran diunggah." },
    mutationFn: async (file: File) => {
      if (UI_MODE) return mockWrite();
      const fd = new FormData();
      fd.set("file", file);
      fd.set("resourceType", resourceType);
      fd.set("resourceId", resourceId);
      fd.set("front", front);
      fd.set("classification", classification);
      const res = await fetch("/api/attachments", { method: "POST", body: fd });
      const j = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(j?.error ?? `Unggah gagal (${res.status})`);
    },
    onSuccess: async () => { setError(null); await qc.invalidateQueries({ queryKey: ["attachments", resourceType, resourceId] }); },
    onError: (e: Error) => setError(e.message),
  });
  const del = useMutation({
    meta: { success: "Lampiran dihapus.", errorToast: true },
    mutationFn: (id: string) => apiDelete(`/api/attachments/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attachments", resourceType, resourceId] }),
  });

  return (
    <section aria-label="Lampiran" className="flex flex-col gap-gutter-sm">
      <h3 className="eyebrow flex items-center gap-gutter-xs"><Icon name="lock" className="text-[16px] text-emerald-300" />Lampiran · AES-256-GCM</h3>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {q.data?.length === 0 && <li className="text-body-sm text-dark-on-surface-variant">Tidak ada lampiran.</li>}
        {q.data?.map((a) => (
          <li key={a.id} className="flex items-center gap-gutter-sm rounded-xl border border-white/[0.07] bg-white/[0.02] px-gutter-sm py-gutter-sm transition-colors hover:bg-white/[0.04]">
            <span className="icon-tile h-8 w-8 shrink-0" aria-hidden="true"><Icon name="description" className="text-[16px]" /></span>
            <a href={`/api/attachments/${a.id}`} className="min-w-0 flex-1 truncate text-body-sm text-dark-on-surface hover:text-dark-primary">{a.fileName}</a>
            <span className="flex items-center gap-gutter-sm">
              <span className="font-mono text-mono-sm text-dark-on-surface-variant">{fmt(a.fileSize)}</span>
              {canWrite && <button type="button" aria-label={`Hapus ${a.fileName}`} disabled={del.isPending} onClick={() => { if (confirm(`Hapus lampiran ${a.fileName}?`)) del.mutate(a.id); }} className="rounded-md p-1 text-dark-on-surface-variant hover:bg-red-500/10 hover:text-red-200"><Icon name="delete" className="text-[18px]" /></button>}
            </span>
          </li>
        ))}
      </ul>
      {canWrite && (
        <>
          <input ref={ref} type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.txt,.docx" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }} />
          <button type="button" disabled={upload.isPending} onClick={() => ref.current?.click()} className={`${btnSecondary} self-start`}>
            <Icon name="attach_file" className="text-[18px]" /> {upload.isPending ? "Mengunggah…" : "Unggah file (maks 10 MB)"}
          </button>
        </>
      )}
      <FormError message={error} />
    </section>
  );
}

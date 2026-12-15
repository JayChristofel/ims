"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { apiDelete } from "@/lib/client-api";
import { useAttachments } from "@/lib/queries";
import type { Classification, Front } from "@/lib/domain";
import { btnSecondary, FormError } from "./fields";

const fmt = (n: number | null) => (n === null ? "" : n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Lampiran terenkripsi (AES-256-GCM di server). Unggah/unduh selalu lewat API ber-RLS. */
export function Attachments({ resourceType, resourceId, front, classification, canWrite }: { resourceType: "daily_reports" | "entity_profiles"; resourceId: string; front: Front; classification: Classification; canWrite: boolean }) {
  const qc = useQueryClient();
  const q = useAttachments(resourceType, resourceId);
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = useMutation({
    mutationFn: async (file: File) => {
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
    mutationFn: (id: string) => apiDelete(`/api/attachments/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attachments", resourceType, resourceId] }),
    onError: (e: Error) => setError(e.message),
  });

  return (
    <section aria-label="Lampiran" className="flex flex-col gap-gutter-sm">
      <h3 className="font-label text-label-lg uppercase text-dark-on-surface-variant">Lampiran (terenkripsi)</h3>
      <ul className="flex flex-col gap-gutter-xs">
        {q.data?.length === 0 && <li className="text-body-sm text-dark-on-surface-variant">Tidak ada lampiran.</li>}
        {q.data?.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-gutter-sm rounded border border-dark-outline-variant bg-dark-surface-container-low px-gutter-md py-gutter-sm">
            <a href={`/api/attachments/${a.id}`} className="truncate text-body-sm text-dark-primary hover:underline">{a.fileName}</a>
            <span className="flex items-center gap-gutter-sm">
              <span className="font-mono text-mono-sm text-dark-on-surface-variant">{fmt(a.fileSize)}</span>
              {canWrite && <button type="button" aria-label={`Hapus ${a.fileName}`} disabled={del.isPending} onClick={() => { if (confirm(`Hapus lampiran ${a.fileName}?`)) del.mutate(a.id); }} className="text-dark-error"><span className="material-symbols-outlined text-title-md" aria-hidden="true">delete</span></button>}
            </span>
          </li>
        ))}
      </ul>
      {canWrite && (
        <>
          <input ref={ref} type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.txt,.docx" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }} />
          <button type="button" disabled={upload.isPending} onClick={() => ref.current?.click()} className={`${btnSecondary} self-start`}>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">attach_file</span> {upload.isPending ? "Mengunggah…" : "Unggah file (maks 10 MB)"}
          </button>
        </>
      )}
      <FormError message={error} />
    </section>
  );
}

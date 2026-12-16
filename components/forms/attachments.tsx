"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { apiDelete } from "@/lib/client-api";
import { UI_MODE } from "@/lib/mock-api";
import { useAttachments } from "@/lib/queries";
import { uploadAttachment } from "@/lib/upload";
import type { Classification, Front } from "@/lib/domain";
import { btnSecondary, FormError } from "./fields";
import { Icon } from "@/components/ui/icon";
import { MediaField } from "./media-field";
import { isMediaAttachment, MediaGallery } from "@/components/shared/media-gallery";
import { removeSessionFile } from "@/lib/session-store";

const fmt = (n: number | null) => (n === null ? "" : n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Lampiran terenkripsi (AES-256-GCM di server). Unggah/unduh selalu lewat API ber-RLS. */
export function Attachments({ resourceType, resourceId, front, classification, canWrite, media: withMedia = false }: { resourceType: "daily_reports" | "entity_profiles"; resourceId: string; front: Front; classification: Classification; canWrite: boolean; media?: boolean }) {
  const qc = useQueryClient();
  const q = useAttachments(resourceType, resourceId);
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const [media, setMedia] = useState<File[]>([]);

  const upload = useMutation({
    meta: { success: "Lampiran diunggah." },
    mutationFn: async (files: File[]) => {
      for (const file of files) {
        await uploadAttachment(file, { resourceType, resourceId, front, classification });
        // Yang sudah terunggah dikeluarkan dari antrean agar tidak terkirim dua kali saat diulang.
        setMedia((m) => m.filter((x) => x !== file));
      }
    },
    onMutate: () => setError(null),
    onError: (e: Error) => setError(e.message),
    onSettled: () => qc.invalidateQueries({ queryKey: ["attachments", resourceType, resourceId] }),
  });
  const del = useMutation({
    meta: { success: "Lampiran dihapus.", errorToast: true },
    mutationFn: async (id: string) => {
      if (UI_MODE && removeSessionFile(id)) return;
      await apiDelete(`/api/attachments/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attachments", resourceType, resourceId] }),
  });

  const gallery = withMedia ? (q.data ?? []).filter(isMediaAttachment) : [];
  const documents = q.data?.filter((a) => !withMedia || !isMediaAttachment(a));
  const remove = (a: { id: string; fileName: string }) => { if (confirm(`Hapus lampiran ${a.fileName}?`)) del.mutate(a.id); };

  return (
    <section aria-label="Lampiran" className="flex flex-col gap-gutter-sm">
      <h3 className="eyebrow flex items-center gap-gutter-xs"><Icon name="lock" className="text-[16px] text-emerald-300" />Lampiran · AES-256-GCM</h3>
      {withMedia && <MediaGallery items={gallery} onDelete={canWrite ? remove : undefined} />}
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {documents?.length === 0 && <li className="text-body-sm text-dark-on-surface-variant">{withMedia ? "Tidak ada dokumen." : "Tidak ada lampiran."}</li>}
        {documents?.map((a) => (
          <li key={a.id} className="flex items-center gap-gutter-sm rounded-xl border border-white/[0.07] bg-white/[0.02] px-gutter-sm py-gutter-sm transition-colors hover:bg-white/[0.04]">
            <span className="icon-tile h-8 w-8 shrink-0" aria-hidden="true"><Icon name="description" className="text-[16px]" /></span>
            <a href={a.url ?? `/api/attachments/${a.id}`} download={a.url ? a.fileName : undefined} className="min-w-0 flex-1 truncate text-body-sm text-dark-on-surface hover:text-dark-primary">{a.fileName}</a>
            <span className="flex items-center gap-gutter-sm">
              <span className="font-mono text-mono-sm text-dark-on-surface-variant">{fmt(a.fileSize)}</span>
              {canWrite && <button type="button" aria-label={`Hapus ${a.fileName}`} disabled={del.isPending} onClick={() => remove(a)} className="rounded-md p-1 text-dark-on-surface-variant hover:bg-red-500/10 hover:text-red-200"><Icon name="delete" className="text-[18px]" /></button>}
            </span>
          </li>
        ))}
      </ul>
      {canWrite && withMedia && (
        <>
          <MediaField files={media} onChange={setMedia} />
          {media.length > 0 && (
            <button type="button" disabled={upload.isPending} onClick={() => upload.mutate(media)} className={`${btnSecondary} self-start`}>
              <Icon name="upload_file" className="text-[18px]" /> {upload.isPending ? "Mengunggah…" : `Unggah ${media.length} file`}
            </button>
          )}
        </>
      )}
      {canWrite && (
        <>
          <input ref={ref} type="file" hidden multiple accept={withMedia ? ".pdf,.txt,.docx" : ".pdf,.png,.jpg,.jpeg,.txt,.docx"} onChange={(e) => { const f = Array.from(e.target.files ?? []); if (f.length) upload.mutate(f); e.target.value = ""; }} />
          <button type="button" disabled={upload.isPending} onClick={() => ref.current?.click()} className={`${btnSecondary} self-start`}>
            <Icon name="attach_file" className="text-[18px]" /> {upload.isPending ? "Mengunggah…" : withMedia ? "Unggah dokumen (maks 10 MB)" : "Unggah file (maks 10 MB)"}
          </button>
        </>
      )}
      <FormError message={error} />
    </section>
  );
}

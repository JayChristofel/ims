"use client";

import { useState } from "react";
import { Modal } from "@/components/shared/modal";
import { Icon } from "@/components/ui/icon";
import type { AttachmentDto } from "@/lib/domain";

export const isMediaAttachment = (a: AttachmentDto) => /^(image|video)\//.test(a.mimeType ?? "");
const srcOf = (a: AttachmentDto) => a.url ?? `/api/attachments/${a.id}`;

/** Kisi foto & video; ketuk untuk melihat ukuran penuh / memutar. */
export function MediaGallery({ items, onDelete }: { items: AttachmentDto[]; onDelete?: (a: AttachmentDto) => void }) {
  const [open, setOpen] = useState<AttachmentDto | null>(null);
  if (items.length === 0) return <p className="text-body-sm text-dark-on-surface-variant">Belum ada foto atau video.</p>;
  return (
    <>
      <ul className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-3">
        {items.map((a) => {
          const video = a.mimeType?.startsWith("video/");
          return (
            <li key={a.id} className="relative overflow-hidden rounded-xl border border-white/10 bg-black/30">
              <button type="button" onClick={() => setOpen(a)} aria-label={`${video ? "Putar" : "Lihat"} ${a.fileName}`} className="block w-full">
                {video ? (
                  <video src={srcOf(a)} muted playsInline preload="metadata" className="aspect-[4/3] w-full object-cover" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- lampiran privat/blob, bukan aset statis
                  <img src={srcOf(a)} alt={a.fileName} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                )}
                {video && <span className="absolute inset-0 flex items-center justify-center"><Icon name="play_arrow" className="rounded-full bg-black/70 p-2 text-[24px] text-white" /></span>}
              </button>
              {onDelete && (
                <button type="button" aria-label={`Hapus ${a.fileName}`} onClick={() => onDelete(a)} className="absolute right-1 top-1 rounded-lg bg-black/70 p-1.5 text-dark-on-surface hover:bg-red-500/80">
                  <Icon name="delete" className="text-[18px]" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <Modal open={open !== null} title={open?.fileName ?? ""} wide onClose={() => setOpen(null)}>
        {open && (open.mimeType?.startsWith("video/") ? (
          <video src={srcOf(open)} controls autoPlay playsInline className="max-h-[70vh] w-full rounded-xl bg-black" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- lampiran privat/blob, bukan aset statis
          <img src={srcOf(open)} alt={open.fileName} className="max-h-[70vh] w-full rounded-xl object-contain" />
        ))}
      </Modal>
    </>
  );
}

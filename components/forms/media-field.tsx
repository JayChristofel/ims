"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { ACCEPT, fileError, isPhoto, isVideo, MAX_FILES } from "@/lib/media";
import { FormError } from "./fields";

const keyOf = (f: File) => `${f.name}-${f.size}-${f.lastModified}`;

/** URL objek dibuat saat elemen terpasang dan dilepas saat dicabut. */
const preview = (file: File) => (el: HTMLImageElement | HTMLVideoElement | null) => {
  if (!el) return;
  const url = URL.createObjectURL(file);
  el.src = url;
  return () => URL.revokeObjectURL(url);
};

/** Pilih banyak foto, video & dokumen (seret atau klik) dengan pratinjau. Terkontrol: pemanggil menyimpan daftar file. */
export function MediaField({ files, onChange, label = "Lampiran", maxBytes }: { files: File[]; onChange: (files: File[]) => void; label?: string; maxBytes?: number }) {
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // Jatuhan yang meleset tidak boleh membuat browser membuka file dan meninggalkan form.
  useEffect(() => {
    const block = (e: DragEvent) => e.preventDefault();
    window.addEventListener("dragover", block);
    window.addEventListener("drop", block);
    return () => { window.removeEventListener("dragover", block); window.removeEventListener("drop", block); };
  }, []);

  function add(picked: File[]) {
    const known = new Set(files.map(keyOf));
    const fresh = picked.filter((f) => !known.has(keyOf(f)));
    const valid = fresh.filter((f) => !fileError(f, maxBytes));
    const next = [...files, ...valid];
    const rejected = fresh.map((f) => fileError(f, maxBytes)).filter(Boolean);
    if (next.length > MAX_FILES) rejected.push(`Maksimal ${MAX_FILES} file.`);
    setError(rejected.join(" ") || null);
    onChange(next.slice(0, MAX_FILES));
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-gutter-sm">
      <legend className="eyebrow mb-gutter-xs">{label}</legend>
      {files.length > 0 && (
        <ul className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-4">
          {files.map((f) => (
            <li key={keyOf(f)} className="relative overflow-hidden rounded-xl border border-white/10 bg-black/30">
              {isVideo(f.type) ? (
                <video ref={preview(f)} controls playsInline preload="metadata" aria-label={f.name} className="aspect-square w-full object-cover" />
              ) : isPhoto(f.type) ? (
                // eslint-disable-next-line @next/next/no-img-element -- pratinjau blob lokal
                <img ref={preview(f)} alt={f.name} className="aspect-square w-full object-cover" />
              ) : (
                <span className="flex aspect-square w-full items-center justify-center text-dark-primary" aria-hidden="true"><Icon name="description" className="text-[32px]" /></span>
              )}
              <p className="truncate px-gutter-sm py-1 text-body-sm text-dark-on-surface-variant">{f.name}</p>
              <button type="button" aria-label={`Buang ${f.name}`} onClick={() => { setError(null); onChange(files.filter((x) => x !== f)); }} className="absolute right-1 top-1 rounded-lg bg-black/70 p-1.5 text-dark-on-surface hover:bg-red-500/80">
                <Icon name="delete" className="text-[18px]" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false); }}
        onDrop={(e) => { e.preventDefault(); setDragging(false); add(Array.from(e.dataTransfer.files)); }}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed px-gutter-md py-gutter-lg text-center transition-colors focus-within:ring-2 focus-within:ring-cyan-300/60",
          dragging ? "border-cyan-300 bg-cyan-400/10" : "border-white/15 bg-white/[0.02] hover:border-cyan-300/50 hover:bg-white/[0.04]",
        )}
      >
        <Icon name="upload_file" className="text-[32px] text-dark-primary" />
        <span className="text-body-md text-dark-on-surface">{dragging ? "Lepaskan untuk menambahkan" : "Seret foto, video, atau dokumen ke sini atau klik untuk memilih"}</span>
        <span className="text-body-sm text-dark-on-surface-variant">Maks. {MAX_FILES} file · {maxBytes ? `${maxBytes / 1024 / 1024} MB per file` : "foto & dokumen 10 MB · video 50 MB"}</span>
        <input type="file" multiple accept={ACCEPT} className="sr-only" onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      </label>
      <FormError message={error} />
    </fieldset>
  );
}

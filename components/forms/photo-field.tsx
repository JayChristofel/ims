"use client";

import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { PHOTO_TYPES, PhotoError, processPhoto } from "@/lib/photo";
import { cn } from "@/lib/utils";

/**
 * Input foto profil: unggah (klik / seret-lepas), pratinjau, ganti, dan hapus.
 * `value`: data URL / URL foto saat ini, atau null bila belum ada foto.
 */
export function PhotoField({ value, onChange, label = "Foto Profil" }: { value: string | null; onChange: (v: string | null) => void; label?: string }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  const take = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await processPhoto(file));
    } catch (e) {
      setError(e instanceof PhotoError ? e.message : "Foto gagal diproses.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-gutter-xs">
      <span id={`${id}-label`} className="font-label text-label-sm uppercase tracking-[0.08em] text-dark-on-surface-variant">{label}</span>
      <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-hint`}
          className={cn(
            "group relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed bg-black/25 transition-colors",
            over ? "border-cyan-300/70 bg-cyan-400/10" : "border-white/15 hover:border-cyan-300/40 hover:bg-white/[0.04]",
          )}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element -- data URL lokal; next/image tidak menambah manfaat
            <img src={value} alt="Pratinjau foto profil" className="h-full w-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-dark-on-surface-variant">
              <Icon name="add_a_photo" className="text-[26px]" />
              <span className="text-[11px]">Pilih foto</span>
            </span>
          )}
          {busy && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/60">
              <Icon name="progress_activity" className="animate-spin text-[24px] text-cyan-200" />
            </span>
          )}
        </button>
        <div className="flex min-w-0 flex-col gap-gutter-sm">
          <div className="flex flex-wrap gap-gutter-sm">
            <Button icon={value ? "photo_camera" : "upload"} onClick={() => input.current?.click()} disabled={busy} className="h-9 py-0">
              {value ? "Ganti Foto" : "Unggah Foto"}
            </Button>
            {value && (
              <Button variant="danger" icon="delete" onClick={() => { setError(null); onChange(null); }} disabled={busy} className="h-9 py-0">
                Hapus
              </Button>
            )}
          </div>
          <p id={`${id}-hint`} className="text-body-sm text-dark-on-surface-variant">
            JPG, PNG, atau WebP, maksimal 8 MB. Foto dipotong persegi 480 px dan metadata (EXIF/GPS) dibuang otomatis.
          </p>
          {error && <p role="alert" className="text-body-sm text-red-300">{error}</p>}
        </div>
      </div>
      <input ref={input} type="file" accept={PHOTO_TYPES.join(",")} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => void take(e.target.files?.[0])} />
    </div>
  );
}

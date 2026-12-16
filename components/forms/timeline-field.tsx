"use client";

/** Timeline aktivitas pada form profil: tanggal, jam, koordinat (bisa dipilih di peta), dan keterangan. */
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import type { ProfileTimelineItem } from "@/lib/domain";
import { localInputValue, useZoneLabel } from "@/lib/time";
import { Field, inputCls } from "./fields";
import { LocationPicker } from "./location-picker";

export interface TimelineRow { key: number; date: string; time: string; latitude: string; longitude: string; text: string }

export const toTimelineRows = (items: ProfileTimelineItem[]): TimelineRow[] =>
  items.map((t, key) => {
    const local = t.at ? localInputValue(new Date(t.at)) : "";
    return { key, date: local ? local.slice(0, 10) : t.date, time: local.slice(11), latitude: t.latitude?.toString() ?? "", longitude: t.longitude?.toString() ?? "", text: t.text };
  });

/** Jam bersifat opsional (data lama hanya bertanggal); bila diisi, disimpan sebagai waktu absolut dari zona perangkat. */
export const fromTimelineRows = (rows: TimelineRow[]): ProfileTimelineItem[] =>
  rows.map((r) => ({
    date: r.date,
    text: r.text.trim(),
    ...(r.time ? { at: new Date(`${r.date}T${r.time}`).toISOString() } : {}),
    ...(r.latitude !== "" && r.longitude !== "" ? { latitude: Number(r.latitude), longitude: Number(r.longitude) } : {}),
  }));

export function TimelineField({ rows, onChange }: { rows: TimelineRow[]; onChange: (rows: TimelineRow[]) => void }) {
  const [mapFor, setMapFor] = useState<number | null>(null);
  const zone = useZoneLabel();
  const set = (key: number, patch: Partial<TimelineRow>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const add = () => {
    const now = localInputValue();
    onChange([...rows, { key: Math.max(-1, ...rows.map((r) => r.key)) + 1, date: now.slice(0, 10), time: now.slice(11), latitude: "", longitude: "", text: "" }]);
  };

  return (
    <fieldset className="flex flex-col gap-gutter-sm">
      <legend className="mb-gutter-xs font-label text-label-sm uppercase tracking-[0.08em] text-dark-on-surface-variant">Timeline Aktivitas</legend>
      {rows.map((r, i) => {
        const n = i + 1;
        const position = r.latitude !== "" && r.longitude !== "" ? { lat: Number(r.latitude), lng: Number(r.longitude) } : null;
        return (
          <div key={r.key} className="flex flex-col gap-gutter-sm rounded-xl border border-white/10 bg-black/20 p-gutter-md">
            <div className="flex items-center justify-between">
              <span className="eyebrow">Aktivitas {n}</span>
              <IconButton icon="delete" label={`Hapus aktivitas ${n}`} onClick={() => { onChange(rows.filter((x) => x.key !== r.key)); if (mapFor === r.key) setMapFor(null); }} />
            </div>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <Field label="Tanggal"><input type="date" required value={r.date} onChange={(e) => set(r.key, { date: e.target.value })} className={`${inputCls} font-mono`} /></Field>
              <Field label={`Jam${zone ? ` (${zone})` : ""}`}><input type="time" value={r.time} onChange={(e) => set(r.key, { time: e.target.value })} className={`${inputCls} font-mono`} /></Field>
              <Field label="Latitude"><input type="number" step="any" min={-90} max={90} required={r.longitude !== ""} value={r.latitude} onChange={(e) => set(r.key, { latitude: e.target.value })} className={`${inputCls} font-mono`} /></Field>
              <Field label="Longitude"><input type="number" step="any" min={-180} max={180} required={r.latitude !== ""} value={r.longitude} onChange={(e) => set(r.key, { longitude: e.target.value })} className={`${inputCls} font-mono`} /></Field>
            </div>
            <Button variant="tool" icon="pin_drop" aria-pressed={mapFor === r.key} onClick={() => setMapFor(mapFor === r.key ? null : r.key)} className="self-start">
              {mapFor === r.key ? "Tutup peta" : "Pilih di peta"}
            </Button>
            {mapFor === r.key && <LocationPicker position={position} onPick={(p) => set(r.key, { latitude: p.lat.toFixed(6), longitude: p.lng.toFixed(6) })} />}
            <Field label="Keterangan"><textarea rows={2} required maxLength={1000} value={r.text} onChange={(e) => set(r.key, { text: e.target.value })} className={inputCls} /></Field>
          </div>
        );
      })}
      <Button variant="tool" icon="add" onClick={add} disabled={rows.length >= 200} className="self-start">Tambah aktivitas</Button>
    </fieldset>
  );
}

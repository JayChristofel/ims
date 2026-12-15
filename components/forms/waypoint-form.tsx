"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiPost } from "@/lib/client-api";
import type { Classification, Front, NetworkNodeDto } from "@/lib/domain";
import { btnPrimary, btnSecondary, Field, FormError, inputCls, numOrUndef, SourceTagFields, str } from "./fields";

/** Nilai default untuk <input type="datetime-local"> (zona waktu lokal browser). */
function nowLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function WaypointForm({
  front,
  clearance,
  entities,
  position,
  onDone,
}: {
  front: Front;
  clearance: Classification;
  entities: NetworkNodeDto[];
  position: { lat: number; lng: number };
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const m = useMutation({
    mutationFn: (fd: FormData) => {
      const local = str(fd, "timestamp");
      return apiPost("/api/movement/waypoints", {
        front,
        entityId: str(fd, "entityId"),
        latitude: numOrUndef(fd, "latitude"),
        longitude: numOrUndef(fd, "longitude"),
        altitude: numOrUndef(fd, "altitude"),
        timestamp: local ? new Date(local).toISOString() : undefined,
        description: str(fd, "description"),
        evidenceUrl: str(fd, "evidenceUrl"),
        source: str(fd, "source"),
        classification: str(fd, "classification"),
        reliability: str(fd, "reliability"),
        infoQuality: str(fd, "infoQuality"),
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["waypoints", front] });
      await qc.invalidateQueries({ queryKey: ["intel"] });
      onDone();
    },
    onError: (e: Error) => setError(e.message),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        m.mutate(new FormData(e.currentTarget));
      }}
      className="flex flex-col gap-gutter-md"
    >
      <div className="grid grid-cols-3 gap-gutter-md">
        <Field label="Latitude"><input name="latitude" type="number" step="any" min={-90} max={90} required defaultValue={position.lat.toFixed(6)} className={`${inputCls} font-mono`} /></Field>
        <Field label="Longitude"><input name="longitude" type="number" step="any" min={-180} max={180} required defaultValue={position.lng.toFixed(6)} className={`${inputCls} font-mono`} /></Field>
        <Field label="Altitude (m)"><input name="altitude" type="number" step="any" className={`${inputCls} font-mono`} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-gutter-md">
        <Field label="Waktu Kejadian"><input name="timestamp" type="datetime-local" required defaultValue={nowLocal()} className={`${inputCls} font-mono`} /></Field>
        <Field label="Entitas (opsional)">
          <select name="entityId" defaultValue="" className={inputCls}>
            <option value="">— Tanpa entitas —</option>
            {entities.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Deskripsi"><textarea name="description" rows={2} maxLength={2000} className={inputCls} /></Field>
      <Field label="Tautan Bukti (http/https)"><input name="evidenceUrl" type="url" maxLength={2000} className={inputCls} placeholder="https://…" /></Field>
      <SourceTagFields clearance={clearance} defaultSource="surveilans_udara" />
      <FormError message={error} />
      <div className="flex justify-end gap-gutter-sm">
        <button type="button" onClick={onDone} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}>{m.isPending ? "Menyimpan…" : "Tambah Waypoint"}</button>
      </div>
    </form>
  );
}

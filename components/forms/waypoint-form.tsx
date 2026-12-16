"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiPost } from "@/lib/client-api";
import type { Classification, Front } from "@/lib/domain";
import { btnPrimary, btnSecondary, Field, FormActions, FormError, inputCls, numOrUndef, SourceTagFields, str } from "./fields";

/** Nilai default untuk <input type="datetime-local"> (zona waktu lokal browser). */
function nowLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function WaypointForm({
  front,
  clearance,
  person,
  position,
  onDone,
}: {
  front: Front;
  clearance: Classification;
  /** Orang pemilik waypoint (node person) — wajib sejak rev 1.3. */
  person: { id: string; label: string; color: string };
  position: { lat: number; lng: number };
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const m = useMutation({
    meta: { success: "Waypoint ditambahkan." },
    mutationFn: (fd: FormData) => {
      const local = str(fd, "timestamp");
      return apiPost("/api/movement/waypoints", {
        front,
        entityId: person.id,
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
      <div className="flex items-center gap-gutter-sm rounded-xl border px-gutter-md py-gutter-sm" style={{ borderColor: `${person.color}55`, background: `${person.color}12` }}>
        <span className="h-3 w-3 rounded-full" style={{ background: person.color, boxShadow: `0 0 10px ${person.color}` }} aria-hidden="true" />
        <span className="text-body-sm text-dark-on-surface-variant">Waypoint untuk</span>
        <strong className="text-body-md text-dark-on-surface">{person.label}</strong>
      </div>
      <Field label="Waktu Kejadian"><input name="timestamp" type="datetime-local" required defaultValue={nowLocal()} className={`${inputCls} font-mono`} /></Field>
      <Field label="Deskripsi"><textarea name="description" rows={2} maxLength={2000} className={inputCls} /></Field>
      <Field label="Tautan Bukti (http/https)"><input name="evidenceUrl" type="url" maxLength={2000} className={inputCls} placeholder="https://…" /></Field>
      <SourceTagFields clearance={clearance} defaultSource="bantek" />
      <FormError message={error} />
      <FormActions>
        <button type="button" onClick={onDone} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}>{m.isPending ? "Menyimpan…" : "Tambah Waypoint"}</button>
      </FormActions>
    </form>
  );
}

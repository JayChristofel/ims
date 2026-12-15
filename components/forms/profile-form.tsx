"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiPatch, apiPost } from "@/lib/client-api";
import { CLASSIFICATIONS, CLASSIFICATION_META, THREAT_LEVELS, THREAT_META, clearanceNum, type Classification, type Front, type ProfileDto } from "@/lib/domain";
import { btnPrimary, btnSecondary, Field, FormActions, FormError, inputCls, str } from "./fields";
import { PhotoField } from "./photo-field";

const lines = (s: string | undefined) => (s ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
const csv = (s: string | undefined) => (s ?? "").split(",").map((l) => l.trim()).filter(Boolean);

export function ProfileForm({ front, clearance, profile, onDone }: { front: Front; clearance: Classification; profile?: ProfileDto; onDone: (id?: string) => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(profile?.photoUrl ?? null);
  const photoChanged = photo !== (profile?.photoUrl ?? null);
  const allowed = CLASSIFICATIONS.filter((c) => clearanceNum(c) <= clearanceNum(clearance));

  const m = useMutation({
    mutationFn: async (fd: FormData) => {
      const body = {
        fullName: str(fd, "fullName"),
        aliases: csv(str(fd, "aliases")),
        bio: str(fd, "bio") ?? "",
        threatLevel: str(fd, "threatLevel"),
        classification: str(fd, "classification"),
        tags: csv(str(fd, "tags")),
        // "Nama | Peran" per baris
        affiliations: lines(str(fd, "affiliations")).map((l) => {
          const [name, role] = l.split("|").map((x) => x.trim());
          return { name, role: role || undefined };
        }),
        // "YYYY-MM-DD | uraian" per baris
        timeline: lines(str(fd, "timeline")).map((l) => {
          const [date, ...rest] = l.split("|");
          return { date: date.trim(), text: rest.join("|").trim() };
        }),
        // Foto hanya dikirim bila berubah (null = hapus).
        ...(photoChanged ? { photoUrl: photo } : {}),
      };
      if (profile) {
        await apiPatch(`/api/profiling/${profile.id}`, body);
        return profile.id;
      }
      return (await apiPost<{ id: string }>("/api/profiling", { ...body, front })).id;
    },
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: ["profiles"] });
      await qc.invalidateQueries({ queryKey: ["profile"] });
      onDone(id);
    },
    onError: (e: Error) => setError(e.message),
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); setError(null); m.mutate(new FormData(e.currentTarget)); }} className="flex flex-col gap-gutter-md">
      <PhotoField value={photo} onChange={setPhoto} />
      <Field label="Nama Lengkap">
        <input name="fullName" required maxLength={160} defaultValue={profile?.fullName} autoFocus className={inputCls} />
      </Field>
      <Field label="Alias" hint="Pisahkan dengan koma.">
        <input name="aliases" defaultValue={profile?.aliases.join(", ")} className={inputCls} />
      </Field>
      <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
        <Field label="Tingkat Ancaman">
          <select name="threatLevel" defaultValue={profile?.threatLevel ?? "low"} className={inputCls}>
            {THREAT_LEVELS.map((t) => <option key={t} value={t}>{THREAT_META[t].label}</option>)}
          </select>
        </Field>
        <Field label="Klasifikasi">
          <select name="classification" defaultValue={profile?.classification ?? (allowed.includes("terbatas") ? "terbatas" : allowed[0])} className={inputCls}>
            {allowed.map((c) => <option key={c} value={c}>{CLASSIFICATION_META[c].label} ({CLASSIFICATION_META[c].level})</option>)}
          </select>
        </Field>
      </div>
      <Field label="Biografi / Dossier">
        <textarea name="bio" rows={4} maxLength={8000} defaultValue={profile?.bio ?? ""} className={inputCls} />
      </Field>
      <Field label="Afiliasi" hint="Satu per baris: Nama | Peran">
        <textarea name="affiliations" rows={3} defaultValue={profile?.affiliations.map((a) => (a.role ? `${a.name} | ${a.role}` : a.name)).join("\n")} className={`${inputCls} font-mono`} />
      </Field>
      <Field label="Timeline Aktivitas" hint="Satu per baris: YYYY-MM-DD | uraian">
        <textarea name="timeline" rows={4} defaultValue={profile?.timeline.map((t) => `${t.date} | ${t.text}`).join("\n")} className={`${inputCls} font-mono`} />
      </Field>
      <Field label="Tag" hint="Pisahkan dengan koma.">
        <input name="tags" defaultValue={profile?.tags.join(", ")} className={inputCls} />
      </Field>
      <FormError message={error} />
      <FormActions>
        <button type="button" onClick={() => onDone()} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}>{m.isPending ? "Menyimpan…" : profile ? "Simpan Perubahan" : "Buat Profil"}</button>
      </FormActions>
    </form>
  );
}

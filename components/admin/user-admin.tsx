"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { btnPrimary, btnSecondary, Field, FormError, inputCls } from "@/components/forms/fields";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { cn } from "@/lib/utils";
import { apiPatch } from "@/lib/client-api";
import { CLASSIFICATIONS, CLASSIFICATION_META, FRONTS, FRONT_META, ROLES, ROLE_LABEL, TEAM_CLUSTERS, TEAM_CLUSTER_META, isTeamCluster, type AdminUserDto, type Front } from "@/lib/domain";
import { TeamClusterBadge } from "@/components/shared/badges";
import { useAdminUsers } from "@/lib/queries";

function EditUser({ u, self, onDone }: { u: AdminUserDto; self: boolean; onDone: () => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: (fd: FormData) => {
      const raw = String(fd.get("teamCluster") ?? "");
      const teamCluster = isTeamCluster(raw) ? raw : null;
      return apiPatch(`/api/admin/users/${u.id}`, {
        fullName: fd.get("fullName"),
        role: fd.get("role"),
        clearance: fd.get("clearance"),
        frontAccess: FRONTS.filter((f) => fd.get(`front_${f}`) === "on"),
        unit: (fd.get("unit") as string)?.trim() || null,
        isActive: fd.get("isActive") === "on",
        // Hanya dikirim bila berubah: kolom team_cluster menunggu migrasi rev 1.2 (server menjawab 501).
        ...(teamCluster !== u.teamCluster ? { teamCluster } : {}),
      });
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["admin-users"] }); onDone(); },
    onError: (e: Error) => setError(e.message),
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); setError(null); m.mutate(new FormData(e.currentTarget)); }} className="flex flex-col gap-gutter-md">
      <p className="font-mono text-mono-sm text-dark-on-surface-variant">{u.email ?? u.id}</p>
      <Field label="Nama Lengkap"><input name="fullName" required maxLength={120} defaultValue={u.fullName} className={inputCls} /></Field>
      <div className="grid grid-cols-2 gap-gutter-md">
        <Field label="Peran">
          <select name="role" defaultValue={u.role} disabled={self} className={inputCls}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
        </Field>
        <Field label="Clearance">
          <select name="clearance" defaultValue={u.clearance} className={inputCls}>{CLASSIFICATIONS.map((c) => <option key={c} value={c}>{CLASSIFICATION_META[c].label} ({CLASSIFICATION_META[c].level})</option>)}</select>
        </Field>
      </div>
      {self && <input type="hidden" name="role" value={u.role} />}
      <Field label="Klaster Tim" hint="Timsus, Penggalangan, atau Bantuan Teknologi. Kosongkan untuk pimpinan/admin lintas klaster.">
        <select name="teamCluster" defaultValue={u.teamCluster ?? ""} className={inputCls}>
          <option value="">— Lintas klaster —</option>
          {TEAM_CLUSTERS.map((c) => <option key={c} value={c}>{TEAM_CLUSTER_META[c].label}</option>)}
        </select>
      </Field>
      <fieldset className="flex flex-wrap gap-gutter-lg rounded-xl border border-white/10 bg-white/[0.02] p-gutter-md">
        <legend className="eyebrow px-gutter-xs">Akses Front</legend>
        {FRONTS.map((f: Front) => (
          <label key={f} className="flex items-center gap-gutter-sm text-body-sm text-dark-on-surface">
            <input type="checkbox" name={`front_${f}`} defaultChecked={u.frontAccess.includes(f)} className="h-4 w-4 accent-[var(--color-dark-primary)]" /> {FRONT_META[f].label}
          </label>
        ))}
      </fieldset>
      <Field label="Unit"><input name="unit" maxLength={120} defaultValue={u.unit ?? ""} className={inputCls} /></Field>
      <label className="flex items-center gap-gutter-sm text-body-sm text-dark-on-surface">
        <input type="checkbox" name="isActive" defaultChecked={u.isActive} disabled={self} className="h-4 w-4 accent-[var(--color-dark-primary)]" /> Akun aktif
      </label>
      {self && <input type="hidden" name="isActive" value="on" />}
      <FormError message={error} />
      <div className="flex justify-end gap-gutter-sm">
        <button type="button" onClick={onDone} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}>{m.isPending ? "Menyimpan…" : "Simpan"}</button>
      </div>
    </form>
  );
}

export function UserAdmin({ selfId }: { selfId: string }) {
  const users = useAdminUsers();
  const [editing, setEditing] = useState<AdminUserDto | null>(null);
  return (
    <div className="flex flex-col gap-gutter-lg">
      {users.data && (
        <div className="grid grid-cols-2 gap-gutter-lg md:grid-cols-4">
          {[
            { l: "Total Pengguna", v: users.data.length, icon: "group" },
            { l: "Aktif", v: users.data.filter((u) => u.isActive).length, icon: "verified_user" },
            { l: "Super Admin", v: users.data.filter((u) => u.role === "super_admin").length, icon: "shield_person" },
            { l: "Clearance Lvl 4", v: users.data.filter((u) => CLASSIFICATION_META[u.clearance].level === 4).length, icon: "encrypted" },
          ].map((c) => (
            <div key={c.l} className="surface flex items-center gap-gutter-md p-gutter-lg">
              <span className="icon-tile h-10 w-10" aria-hidden="true"><span className="material-symbols-outlined text-[20px]">{c.icon}</span></span>
              <span className="flex flex-col"><span className="font-display text-[24px] font-semibold tabular-nums text-dark-on-surface">{c.v}</span><span className="eyebrow !text-[9.5px]">{c.l}</span></span>
            </div>
          ))}
        </div>
      )}
      {users.isPending ? <Skeleton className="h-64" /> : users.isError ? <p role="alert" className="text-body-sm text-red-300">{users.error.message}</p> : (
        <div className="surface overflow-x-auto">
          <table className="data-table min-w-[820px]">
            <caption className="sr-only">Daftar pengguna sistem</caption>
            <thead>
              <tr>
                {["Pengguna", "Peran", "Klaster", "Clearance", "Front", "Status", ""].map((h, i) => <th key={i} scope="col">{h || <span className="sr-only">Aksi</span>}</th>)}
              </tr>
            </thead>
            <tbody>
              {users.data.map((u) => (
                <tr key={u.id} className={cn(!u.isActive && "opacity-60")}>
                  <td>
                    <span className="flex items-center gap-gutter-md">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500/80 to-violet-600/80 font-display text-[12px] font-bold text-white" aria-hidden="true">
                        {u.fullName.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-dark-on-surface">{u.fullName}</span>
                        <span className="truncate font-mono text-[11px] text-dark-on-surface-variant">{u.email ?? "—"}{u.unit ? ` · ${u.unit}` : ""}</span>
                      </span>
                    </span>
                  </td>
                  <td><span className={cn("rounded-full border px-2.5 py-0.5 font-label text-label-sm", u.role === "super_admin" ? "border-cyan-300/30 bg-cyan-400/10 text-cyan-100" : "border-white/10 bg-white/[0.03] text-dark-on-surface")}>{ROLE_LABEL[u.role]}</span></td>
                  <td><TeamClusterBadge cluster={u.teamCluster} compact /></td>
                  <td>
                    <span className="flex items-center gap-1" aria-label={`Clearance level ${CLASSIFICATION_META[u.clearance].level}`}>
                      {[1, 2, 3, 4].map((l) => <span key={l} className={cn("h-3 w-1.5 rounded-sm", l <= CLASSIFICATION_META[u.clearance].level ? "bg-dark-primary shadow-[0_0_6px_#22d3ee]" : "bg-white/10")} aria-hidden="true" />)}
                      <span className="ml-1 font-mono text-[11px] text-dark-on-surface-variant">{CLASSIFICATION_META[u.clearance].label}</span>
                    </span>
                  </td>
                  <td>
                    <span className="flex flex-wrap gap-1">
                      {u.frontAccess.length === 0 && <span className="text-dark-outline">—</span>}
                      {u.frontAccess.map((f) => <span key={f} className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] px-2 py-0.5 text-[11.5px]"><span className={cn("h-1.5 w-1.5 rounded-full", FRONT_META[f].dot)} aria-hidden="true" />{FRONT_META[f].label.replace("Front ", "")}</span>)}
                    </span>
                  </td>
                  <td>{u.isActive ? <span className="inline-flex items-center gap-1.5 text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" aria-hidden="true" />Aktif</span> : <span className="inline-flex items-center gap-1.5 text-red-300"><span className="h-1.5 w-1.5 rounded-full bg-red-400" aria-hidden="true" />Nonaktif</span>}</td>
                  <td className="text-right"><button type="button" onClick={() => setEditing(u)} className={cn(btnSecondary, "h-8 px-3 py-0")}><span className="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>Ubah</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="flex items-center gap-gutter-sm text-body-sm text-dark-on-surface-variant"><span className="material-symbols-outlined text-[16px] text-dark-primary" aria-hidden="true">info</span>Pembuatan akun dan reset MFA dilakukan lewat dashboard Supabase (sistem tertutup, tanpa sign-up publik).</p>
      <Modal open={editing !== null} title="Ubah Pengguna" onClose={() => setEditing(null)}>
        {editing && <EditUser u={editing} self={editing.id === selfId} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}

"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { btnPrimary, btnSecondary, Field, FormError, inputCls } from "@/components/forms/fields";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { apiPatch } from "@/lib/client-api";
import { CLASSIFICATIONS, CLASSIFICATION_META, FRONTS, FRONT_META, ROLES, ROLE_LABEL, type AdminUserDto, type Front } from "@/lib/domain";
import { useAdminUsers } from "@/lib/queries";

function EditUser({ u, self, onDone }: { u: AdminUserDto; self: boolean; onDone: () => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: (fd: FormData) =>
      apiPatch(`/api/admin/users/${u.id}`, {
        fullName: fd.get("fullName"),
        role: fd.get("role"),
        clearance: fd.get("clearance"),
        frontAccess: FRONTS.filter((f) => fd.get(`front_${f}`) === "on"),
        unit: (fd.get("unit") as string)?.trim() || null,
        isActive: fd.get("isActive") === "on",
      }),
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
      <fieldset className="flex flex-wrap gap-gutter-lg rounded border border-dark-outline-variant p-gutter-md">
        <legend className="px-gutter-xs font-label text-label-sm text-dark-on-surface-variant">Akses Front</legend>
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
      {users.isPending ? <Skeleton className="h-64" /> : users.isError ? <p role="alert" className="text-body-sm text-dark-error">{users.error.message}</p> : (
        <div className="overflow-x-auto rounded-md border border-dark-outline-variant">
          <table className="w-full min-w-[760px] text-left">
            <caption className="sr-only">Daftar pengguna sistem</caption>
            <thead className="bg-dark-surface-container-high">
              <tr className="font-label text-label-sm uppercase text-dark-on-surface-variant">
                {["Nama", "Email", "Peran", "Clearance", "Front", "Status", ""].map((h, i) => <th key={i} scope="col" className="px-gutter-md py-gutter-sm">{h || <span className="sr-only">Aksi</span>}</th>)}
              </tr>
            </thead>
            <tbody>
              {users.data.map((u) => (
                <tr key={u.id} className="border-t border-dark-outline-variant bg-dark-surface-container">
                  <td className="px-gutter-md py-gutter-sm text-body-sm text-dark-on-surface">{u.fullName}</td>
                  <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-dark-on-surface-variant">{u.email ?? "—"}</td>
                  <td className="px-gutter-md py-gutter-sm text-body-sm text-dark-on-surface">{ROLE_LABEL[u.role]}</td>
                  <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums text-dark-primary">{CLASSIFICATION_META[u.clearance].level}</td>
                  <td className="px-gutter-md py-gutter-sm text-body-sm text-dark-on-surface-variant">{u.frontAccess.map((f) => FRONT_META[f].label).join(", ") || "—"}</td>
                  <td className="px-gutter-md py-gutter-sm text-body-sm">{u.isActive ? <span className="text-dark-secondary">Aktif</span> : <span className="text-dark-error">Nonaktif</span>}</td>
                  <td className="px-gutter-md py-gutter-sm text-right"><button type="button" onClick={() => setEditing(u)} className={btnSecondary}>Ubah</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-body-sm text-dark-on-surface-variant">Pembuatan akun dan reset MFA dilakukan lewat dashboard Supabase (sistem tertutup, tanpa sign-up publik).</p>
      <Modal open={editing !== null} title="Ubah Pengguna" onClose={() => setEditing(null)}>
        {editing && <EditUser u={editing} self={editing.id === selfId} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}

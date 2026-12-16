"use client";

import { useState } from "react";
import { btnDanger, btnPrimary, btnSecondary, Field, FormActions, FormError, inputCls } from "@/components/forms/fields";
import { Modal } from "@/components/shared/modal";
import { Icon } from "@/components/ui/icon";
import { ACTIONS, ACTION_LABEL, ALL_PERMISSIONS, MODULES, togglePermission, type Action, type ManagedUser, type Permission, type RoleDef } from "@/lib/access";
import { cn } from "@/lib/utils";
import { useAccessStore } from "@/stores/access-store";
import { toast } from "@/stores/toast-store";

function RoleForm({ role, taken, onSave, onCancel }: { role: RoleDef | null; taken: string[]; onSave: (r: RoleDef) => void; onCancel: () => void }) {
  const roles = useAccessStore((s) => s.roles);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-gutter-md"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const label = String(f.get("label") ?? "").trim();
        if (!label) return setError("Nama peran wajib diisi.");
        if (taken.includes(label.toLowerCase())) return setError("Nama peran sudah dipakai.");
        const base = roles.find((r) => r.id === f.get("base"));
        onSave({
          id: role?.id ?? crypto.randomUUID(),
          label,
          description: String(f.get("description") ?? "").trim(),
          permissions: role?.permissions ?? base?.permissions ?? [],
          system: role?.system ?? false,
        });
      }}
    >
      <Field label="Nama Peran"><input name="label" required maxLength={40} defaultValue={role?.label} className={inputCls} /></Field>
      <Field label="Deskripsi"><input name="description" maxLength={160} defaultValue={role?.description} className={inputCls} /></Field>
      {!role && (
        <Field label="Salin izin dari" hint="Bisa diubah setelah peran dibuat.">
          <select name="base" defaultValue="viewer" className={inputCls}>
            <option value="">— Tanpa izin —</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </Field>
      )}
      <FormError message={error} />
      <FormActions>
        <button type="button" onClick={onCancel} className={btnSecondary}>Batal</button>
        <button type="submit" className={btnPrimary}>Simpan</button>
      </FormActions>
    </form>
  );
}

export function RoleAdmin({ users, editable }: { users: ManagedUser[]; editable: boolean }) {
  const { roles, saveRole, removeRole } = useAccessStore();
  const [selectedId, setSelectedId] = useState("analyst");
  const [form, setForm] = useState<"new" | "edit" | null>(null);
  const role = roles.find((r) => r.id === selectedId) ?? roles[0];
  const members = (id: string) => users.filter((u) => u.role === id).length;
  // Super Admin selalu penuh agar tidak ada yang terkunci dari pengaturan akses.
  const locked = !editable || role.id === "super_admin";
  const granted = new Set<Permission>(role.permissions);

  return (
    <div className="grid gap-gutter-lg lg:grid-cols-[minmax(240px,300px)_1fr]">
      <div className="flex flex-col gap-gutter-sm">
        <ul className="flex flex-col gap-gutter-xs">
          {roles.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                aria-pressed={r.id === role.id}
                onClick={() => setSelectedId(r.id)}
                className={cn("flex w-full flex-col gap-0.5 rounded-xl border px-gutter-md py-gutter-sm text-left transition-colors", r.id === role.id ? "border-cyan-300/30 bg-cyan-400/10" : "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]")}
              >
                <span className="flex items-center justify-between gap-gutter-sm">
                  <span className="truncate font-label text-label-lg text-dark-on-surface">{r.label}</span>
                  <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums text-dark-on-surface-variant"><Icon name="group" className="text-[16px]" />{members(r.id)}</span>
                </span>
                <span className="font-mono text-[10.5px] text-dark-on-surface-variant">{r.permissions.length}/{ALL_PERMISSIONS.length} izin · {r.system ? "bawaan" : "kustom"}</span>
              </button>
            </li>
          ))}
        </ul>
        {editable && <button type="button" onClick={() => setForm("new")} className={btnSecondary}><Icon name="add" className="text-[18px]" />Peran Baru</button>}
      </div>

      <section aria-label={`Izin peran ${role.label}`} className="surface flex min-w-0 flex-col">
        <header className="flex flex-wrap items-start justify-between gap-gutter-md border-b border-white/[0.07] p-gutter-lg">
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="font-display text-[19px] font-semibold text-dark-on-surface">{role.label}</h2>
            <p className="text-body-sm text-dark-on-surface-variant">{role.description || "—"}</p>
          </div>
          {editable && !role.system && (
            <div className="flex gap-gutter-sm">
              <button type="button" onClick={() => setForm("edit")} className={btnSecondary}><Icon name="edit" className="text-[18px]" />Ubah</button>
              <button
                type="button"
                className={btnDanger}
                disabled={members(role.id) > 0}
                title={members(role.id) > 0 ? "Pindahkan penggunanya ke peran lain dulu" : undefined}
                onClick={() => { if (!window.confirm(`Hapus peran ${role.label}?`)) return; removeRole(role.id); toast("success", `Peran ${role.label} dihapus.`); }}
              >
                <Icon name="delete" className="text-[18px]" />Hapus
              </button>
            </div>
          )}
        </header>
        <div className="overflow-x-auto">
          <table className="data-table min-w-[520px]">
            <caption className="sr-only">Matriks izin peran {role.label}</caption>
            <thead>
              <tr>
                <th scope="col">Modul</th>
                {ACTIONS.map((a) => <th key={a} scope="col" className="!text-center">{ACTION_LABEL[a]}</th>)}
              </tr>
            </thead>
            <tbody>
              {MODULES.map((m) => (
                <tr key={m.id}>
                  <td className="text-dark-on-surface">{m.label}</td>
                  {ACTIONS.map((a) => (
                    <td key={a} className="!text-center">
                      {(m.actions as readonly Action[]).includes(a) ? (
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[var(--color-dark-primary)] disabled:opacity-60"
                          aria-label={`${ACTION_LABEL[a]} ${m.label}`}
                          checked={granted.has(`${m.id}.${a}`)}
                          disabled={locked}
                          onChange={() => { saveRole({ ...role, permissions: togglePermission(role.permissions, m.id, a) }); toast("success", `Izin peran ${role.label} diperbarui.`); }}
                        />
                      ) : (
                        <span className="text-dark-outline" aria-hidden="true">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {locked && (
          <p className="flex items-center gap-gutter-sm border-t border-white/[0.07] p-gutter-md text-body-sm text-dark-on-surface-variant">
            <Icon name="lock" className="text-[16px]" />
            {editable ? "Izin Super Admin dikunci penuh." : "Peran bawaan database; pengaturan izin kustom belum didukung backend."}
          </p>
        )}
      </section>

      <Modal open={form !== null} title={form === "new" ? "Peran Baru" : "Ubah Peran"} onClose={() => setForm(null)}>
        <RoleForm
          role={form === "edit" ? role : null}
          taken={roles.filter((r) => form === "new" || r.id !== role.id).map((r) => r.label.toLowerCase())}
          onCancel={() => setForm(null)}
          onSave={(r) => { saveRole(r); setSelectedId(r.id); setForm(null); toast("success", form === "new" ? `Peran ${r.label} dibuat.` : `Peran ${r.label} diperbarui.`); }}
        />
      </Modal>
    </div>
  );
}

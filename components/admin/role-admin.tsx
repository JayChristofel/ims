"use client";

import { useState } from "react";
import { btnDanger, btnPrimary, btnSecondary, Field, FormActions, FormError, inputCls } from "@/components/forms/fields";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { Icon } from "@/components/ui/icon";
import {
  ACTIONS, ACTION_LABEL, ALL_PERMISSIONS, MODULES, SCOPES, isAccessManager, normalizePermissions, togglePermission, withinAccess,
  type Access, type Action, type ManagedUser, type Permission, type RoleDef, type ScopeId,
} from "@/lib/access";
import { cn } from "@/lib/utils";
import { toast } from "@/stores/toast-store";
import { useRoleMutations, useRoles, type RoleWithMembers } from "./use-roles";

function RoleForm({ role, roles, me, onDone }: { role: RoleDef | null; roles: RoleDef[]; me: Access; onDone: (id?: string) => void }) {
  const { create, update } = useRoleMutations();
  const [error, setError] = useState<string | null>(null);
  const pending = create.isPending || update.isPending;
  const sources = roles.filter((r) => withinAccess(me, r));
  return (
    <form
      className="flex flex-col gap-gutter-md"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        const f = new FormData(e.currentTarget);
        const label = String(f.get("label") ?? "").trim();
        const description = String(f.get("description") ?? "").trim();
        if (!label) return setError("Nama peran wajib diisi.");
        if (roles.some((r) => r.id !== role?.id && r.label.toLowerCase() === label.toLowerCase())) return setError("Nama peran sudah dipakai.");
        if (role) return update.mutate({ role, patch: { label, description } }, { onSuccess: () => { toast("success", `Peran ${label} diperbarui.`); onDone(); }, onError: (err) => setError(err.message) });
        const source = sources.find((r) => r.id === f.get("copy"));
        const permissions = source ? source.permissions : normalizePermissions(me.permissions.filter((p) => p.endsWith(".view")));
        const scopes = { allFronts: !!source?.allFronts, crossTeam: !!source?.crossTeam, manageAll: !!source?.manageAll };
        create.mutate({ label, description, permissions, ...scopes }, { onSuccess: (id) => { toast("success", `Peran ${label} dibuat.`); onDone(id); }, onError: (err) => setError(err.message) });
      }}
    >
      <Field label="Nama Peran"><input name="label" required maxLength={40} defaultValue={role?.label} className={inputCls} /></Field>
      <Field label="Deskripsi"><input name="description" maxLength={160} defaultValue={role?.description} className={inputCls} /></Field>
      {!role && (
        <Field label="Salin izin & cakupan dari" hint="Titik awal saja; semuanya bisa diubah setelah peran dibuat. Hanya peran yang tidak melebihi akses Anda yang bisa disalin.">
          <select name="copy" defaultValue="" className={inputCls}>
            <option value="">— Hanya izin Lihat —</option>
            {sources.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </Field>
      )}
      <FormError message={error} />
      <FormActions>
        <button type="button" onClick={() => onDone()} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={pending} className={btnPrimary}>{pending ? "Menyimpan…" : "Simpan"}</button>
      </FormActions>
    </form>
  );
}

export function RoleAdmin({ users, me }: { users: ManagedUser[]; me: Access }) {
  const { roles, isPending, error } = useRoles();
  const { update, remove } = useRoleMutations();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<"new" | "edit" | null>(null);
  const can = (a: Action) => me.permissions.includes(`users.${a}`);
  if (error) return <p role="alert" className="text-body-sm text-red-300">{error.message}</p>;
  if (isPending) return <Skeleton className="h-96" />;
  if (!roles.length && !can("create")) return <p className="text-body-sm text-dark-on-surface-variant">Belum ada peran.</p>;

  const role: RoleWithMembers | undefined = roles.find((r) => r.id === selectedId) ?? roles[0];
  const members = (r: RoleWithMembers) => r.members ?? users.filter((u) => u.role === r.id).length;
  const above = !!role && !withinAccess(me, role);
  const own = role?.id === me.roleId;
  const locked = !role || !can("edit") || above;
  const granted = new Set<Permission>(role?.permissions ?? []);
  const deleteBlock = !role
    ? null
    : above
      ? "Peran ini memiliki izin atau cakupan yang tidak Anda miliki, jadi tidak dapat Anda ubah atau hapus."
      : members(role) > 0
        ? `Peran ini masih dipakai ${members(role)} pengguna. Pindahkan penggunanya ke peran lain sebelum menghapus.`
        : null;

  const save = (patch: Partial<Pick<RoleDef, "permissions" | ScopeId>>, what: string) =>
    role && update.mutate({ role, patch }, { onSuccess: () => toast("success", `${what} peran ${role.label} diperbarui.`) });

  return (
    <div className="grid gap-gutter-lg lg:grid-cols-[minmax(240px,300px)_1fr]">
      <div className="flex flex-col gap-gutter-sm">
        <ul className="flex flex-col gap-gutter-xs">
          {roles.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                aria-pressed={r.id === role?.id}
                onClick={() => setSelectedId(r.id)}
                className={cn("flex w-full flex-col gap-0.5 rounded-xl border px-gutter-md py-gutter-sm text-left transition-colors", r.id === role?.id ? "border-cyan-300/30 bg-cyan-400/10" : "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]")}
              >
                <span className="flex items-center justify-between gap-gutter-sm">
                  <span className="truncate font-label text-label-lg text-dark-on-surface">{r.label}</span>
                  <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums text-dark-on-surface-variant"><Icon name="group" className="text-[16px]" />{members(r)}</span>
                </span>
                <span className="font-mono text-[10.5px] text-dark-on-surface-variant">
                  {r.permissions.length}/{ALL_PERMISSIONS.length} izin{SCOPES.filter((s) => r[s.id]).map((s) => ` · ${s.label.toLowerCase()}`).join("")}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {can("create") && <button type="button" onClick={() => setForm("new")} className={btnSecondary}><Icon name="add" className="text-[18px]" />Peran Baru</button>}
      </div>

      {role && (
        <section aria-label={`Izin peran ${role.label}`} className="surface flex min-w-0 flex-col">
          <header className="flex flex-wrap items-start justify-between gap-gutter-md border-b border-white/[0.07] p-gutter-lg">
            <div className="min-w-0 flex-1 basis-56">
              <h2 className="font-display text-[19px] font-semibold text-dark-on-surface">{role.label}</h2>
              <p className="text-body-sm text-dark-on-surface-variant">{role.description || "—"}</p>
              {own && <p className="mt-1 font-mono text-[11px] text-cyan-200">Peran yang sedang Anda pakai</p>}
            </div>
            <div className="flex flex-wrap gap-gutter-sm">
              {can("edit") && !above && <button type="button" onClick={() => setForm("edit")} className={btnSecondary}><Icon name="edit" className="text-[18px]" />Ubah</button>}
              {can("delete") && (
                <button
                  type="button"
                  className={btnDanger}
                  disabled={!!deleteBlock || remove.isPending}
                  title={deleteBlock ?? undefined}
                  onClick={() => { if (window.confirm(`Hapus peran ${role.label}? Tindakan ini tidak dapat dibatalkan.`)) remove.mutate(role, { onSuccess: () => { toast("success", `Peran ${role.label} dihapus.`); setSelectedId(null); } }); }}
                >
                  <Icon name="delete" className="text-[18px]" />Hapus
                </button>
              )}
            </div>
            {can("delete") && deleteBlock && (
              <p className="flex basis-full items-center gap-gutter-xs text-body-sm text-dark-on-surface-variant"><Icon name="info" className="text-[16px]" />{deleteBlock}</p>
            )}
          </header>

          <fieldset className="grid gap-gutter-sm border-b border-white/[0.07] p-gutter-lg sm:grid-cols-3">
            <legend className="sr-only">Cakupan peran</legend>
            {SCOPES.map((s) => {
              const notMine = !me[s.id];
              return (
                <label key={s.id} className={cn("flex items-start gap-gutter-sm rounded-xl border border-white/[0.07] bg-white/[0.02] p-gutter-sm", (locked || notMine) && "opacity-70")} title={notMine ? "Anda tidak memiliki cakupan ini" : undefined}>
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-[var(--color-dark-primary)]"
                    checked={role[s.id]}
                    disabled={locked || update.isPending || (notMine && !role[s.id])}
                    onChange={(e) => save({ [s.id]: e.target.checked }, "Cakupan")}
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="font-label text-label-lg text-dark-on-surface">{s.label}</span>
                    <span className="text-[12px] leading-snug text-dark-on-surface-variant">{s.hint}</span>
                  </span>
                </label>
              );
            })}
          </fieldset>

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
                    {ACTIONS.map((a) => {
                      const p: Permission = `${m.id}.${a}`;
                      if (!(m.actions as readonly Action[]).includes(a)) return <td key={a} className="!text-center"><span className="text-dark-outline" aria-hidden="true">—</span></td>;
                      const notMine = !me.permissions.includes(p);
                      return (
                        <td key={a} className="!text-center">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[var(--color-dark-primary)] disabled:opacity-40"
                            aria-label={`${ACTION_LABEL[a]} ${m.label}`}
                            title={notMine ? "Anda tidak memiliki izin ini, jadi tidak dapat memberikannya" : undefined}
                            checked={granted.has(p)}
                            disabled={locked || update.isPending || (notMine && !granted.has(p))}
                            onChange={() => save({ permissions: togglePermission(role.permissions, m.id, a) }, "Izin")}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="flex items-start gap-gutter-sm border-t border-white/[0.07] p-gutter-md text-body-sm text-dark-on-surface-variant">
            <Icon name={locked ? "lock" : "info"} className="mt-0.5 text-[16px]" />
            {!can("edit")
              ? "Peran Anda tidak memiliki izin mengubah peran."
              : above
                ? "Peran ini memiliki akses melebihi akses Anda."
                : `Perubahan langsung tersimpan dan berlaku untuk semua anggota peran ini.${own && isAccessManager(role) ? " Izin Lihat/Ubah Manajemen User pada peran Anda sendiri tidak dapat dilepas." : ""} Izin dan cakupan yang tidak Anda miliki tidak dapat diberikan.`}
          </p>
        </section>
      )}

      <Modal open={form !== null} title={form === "new" ? "Peran Baru" : "Ubah Peran"} onClose={() => setForm(null)}>
        {form && <RoleForm role={form === "edit" ? (role ?? null) : null} roles={roles} me={me} onDone={(id) => { if (id) setSelectedId(id); setForm(null); }} />}
      </Modal>
    </div>
  );
}

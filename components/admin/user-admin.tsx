"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { btnPrimary, btnSecondary, Field, FormError, inputCls, FormActions } from "@/components/forms/fields";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { cn } from "@/lib/utils";
import { apiPatch } from "@/lib/client-api";
import { CLASSIFICATIONS, CLASSIFICATION_META, FRONTS, FRONT_META, TEAM_CLUSTERS, TEAM_CLUSTER_META, isTeamCluster, type Classification, type Front } from "@/lib/domain";
import { TeamClusterBadge } from "@/components/shared/badges";
import { useAdminUsers } from "@/lib/queries";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { RoleAdmin } from "@/components/admin/role-admin";
import type { ManagedUser } from "@/lib/access";
import { UI_MODE } from "@/lib/mock-api";
import { useAccessStore } from "@/stores/access-store";
import { toast } from "@/stores/toast-store";

const emptyUser = (): ManagedUser => ({ id: crypto.randomUUID(), email: "", fullName: "", role: "viewer", clearance: "biasa", frontAccess: [], unit: null, isActive: true, teamCluster: null });

function UserForm({ u, isNew, self, users, onDone }: { u: ManagedUser; isNew: boolean; self: boolean; users: ManagedUser[]; onDone: () => void }) {
  const qc = useQueryClient();
  const roles = useAccessStore((s) => s.roles);
  const setUsers = useAccessStore((s) => s.setUsers);
  const [error, setError] = useState<string | null>(null);
  const m = useMutation({
    meta: { success: isNew ? "Pengguna ditambahkan." : "Perubahan pengguna disimpan." },
    mutationFn: async (fd: FormData) => {
      const raw = String(fd.get("teamCluster") ?? "");
      const next = {
        fullName: String(fd.get("fullName") ?? "").trim(),
        role: String(fd.get("role")),
        clearance: fd.get("clearance") as Classification,
        frontAccess: FRONTS.filter((f) => fd.get(`front_${f}`) === "on"),
        unit: (fd.get("unit") as string)?.trim() || null,
        isActive: fd.get("isActive") === "on",
        teamCluster: isTeamCluster(raw) ? raw : null,
      };
      if (UI_MODE) {
        const email = isNew ? String(fd.get("email") ?? "").trim().toLowerCase() : u.email;
        if (isNew && users.some((x) => x.email?.toLowerCase() === email)) throw new Error("Email sudah terdaftar.");
        const saved: ManagedUser = { ...u, ...next, email };
        setUsers(isNew ? [...users, saved] : users.map((x) => (x.id === u.id ? saved : x)));
        return;
      }
      const { teamCluster, ...rest } = next;
      // teamCluster hanya dikirim bila berubah: kolom team_cluster menunggu migrasi rev 1.2 (server menjawab 501).
      await apiPatch(`/api/admin/users/${u.id}`, { ...rest, ...(teamCluster !== u.teamCluster ? { teamCluster } : {}) });
    },
    onSuccess: async () => { if (!UI_MODE) await qc.invalidateQueries({ queryKey: ["admin-users"] }); onDone(); },
    onError: (e: Error) => setError(e.message),
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); setError(null); m.mutate(new FormData(e.currentTarget)); }} className="flex flex-col gap-gutter-md">
      {isNew
        ? <Field label="Email"><input name="email" type="email" required maxLength={160} autoComplete="off" className={inputCls} /></Field>
        : <p className="break-all font-mono text-mono-sm text-dark-on-surface-variant">{u.email ?? u.id}</p>}
      <Field label="Nama Lengkap"><input name="fullName" required maxLength={120} defaultValue={u.fullName} className={inputCls} /></Field>
      <div className="grid grid-cols-2 gap-gutter-md">
        <Field label="Peran">
          <select name="role" defaultValue={u.role} disabled={self} className={inputCls}>{roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
        </Field>
        <Field label="Clearance">
          <select name="clearance" defaultValue={u.clearance} className={inputCls}>{CLASSIFICATIONS.map((c) => <option key={c} value={c}>{CLASSIFICATION_META[c].label} ({CLASSIFICATION_META[c].level})</option>)}</select>
        </Field>
      </div>
      {self && <input type="hidden" name="role" value={u.role} />}
      <Field label="Tim" hint="Tim 1–5, Timsus, atau Tim Bantek. Kosongkan untuk pimpinan/admin lintas tim.">
        <select name="teamCluster" defaultValue={u.teamCluster ?? ""} className={inputCls}>
          <option value="">— Lintas tim —</option>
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
      <FormActions>
        <button type="button" onClick={onDone} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}>{m.isPending ? "Menyimpan…" : "Simpan"}</button>
      </FormActions>
    </form>
  );
}

type Tab = "users" | "roles";

export function UserAdmin({ selfId }: { selfId: string }) {
  const query = useAdminUsers();
  const { roles, users: edited, setUsers } = useAccessStore();
  const [tab, setTab] = useState<Tab>("users");
  const [editing, setEditing] = useState<{ user: ManagedUser; isNew: boolean } | null>(null);
  const list: ManagedUser[] = edited ?? query.data ?? [];
  const roleLabel = (id: string) => roles.find((r) => r.id === id)?.label ?? id;
  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <Tabs label="Bagian manajemen" tabs={[{ id: "users", label: "Pengguna", icon: "group" }, { id: "roles", label: "Peran & Izin", icon: "shield_person" }]} value={tab} onChange={setTab} />
        {UI_MODE && tab === "users" && (
          <button type="button" disabled={!query.data} onClick={() => setEditing({ user: emptyUser(), isNew: true })} className={cn(btnPrimary, "w-full sm:w-auto")}><Icon name="person_add" className="text-[18px]" />Tambah Pengguna</button>
        )}
      </div>
      {tab === "roles" ? (
        <div role="tabpanel" id="tabpanel-roles" aria-labelledby="tab-roles"><RoleAdmin users={list} editable={UI_MODE} /></div>
      ) : (
      <div role="tabpanel" id="tabpanel-users" aria-labelledby="tab-users" className="flex flex-col gap-gutter-lg">
      {query.data && (
        <div className="grid grid-cols-2 gap-gutter-lg md:grid-cols-4">
          {[
            { l: "Total Pengguna", v: list.length, icon: "group" },
            { l: "Aktif", v: list.filter((u) => u.isActive).length, icon: "verified_user" },
            { l: "Super Admin", v: list.filter((u) => u.role === "super_admin").length, icon: "shield_person" },
            { l: "Clearance Lvl 4", v: list.filter((u) => CLASSIFICATION_META[u.clearance].level === 4).length, icon: "encrypted" },
          ].map((c) => (
            <div key={c.l} className="surface flex items-center gap-gutter-md p-gutter-lg">
              <span className="icon-tile h-10 w-10" aria-hidden="true"><Icon name={c.icon} className="text-[20px]" /></span>
              <span className="flex flex-col"><span className="font-display text-[24px] font-semibold tabular-nums text-dark-on-surface">{c.v}</span><span className="eyebrow !text-[9.5px]">{c.l}</span></span>
            </div>
          ))}
        </div>
      )}
      {query.isPending ? <Skeleton className="h-64" /> : query.isError ? <p role="alert" className="text-body-sm text-red-300">{query.error.message}</p> : (
        <div className="surface overflow-x-auto">
          <table className="data-table min-w-[820px]">
            <caption className="sr-only">Daftar pengguna sistem</caption>
            <thead>
              <tr>
                {["Pengguna", "Peran", "Tim", "Clearance", "Front", "Status", ""].map((h, i) => <th key={i} scope="col">{h || <span className="sr-only">Aksi</span>}</th>)}
              </tr>
            </thead>
            <tbody>
              {list.map((u) => (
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
                  <td><span className={cn("inline-flex h-5 items-center whitespace-nowrap rounded-full border px-2 font-label text-[10.5px] leading-none tracking-[0.04em]", u.role === "super_admin" ? "border-cyan-300/30 bg-cyan-400/10 text-cyan-100" : "border-white/10 bg-white/[0.03] text-dark-on-surface")}>{roleLabel(u.role)}</span></td>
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
                  <td>
                    <span className="flex justify-end gap-gutter-xs">
                      <button type="button" onClick={() => setEditing({ user: u, isNew: false })} className={cn(btnSecondary, "h-8 px-3 py-0")}><Icon name="edit" className="text-[16px]" />Ubah</button>
                      {UI_MODE && u.id !== selfId && (
                        <IconButton icon="delete" label={`Hapus ${u.fullName}`} iconClassName="text-[18px]" className="h-8 w-8 hover:!bg-red-500/10 hover:!text-red-200" onClick={() => { if (!window.confirm(`Hapus pengguna ${u.fullName}?`)) return; setUsers(list.filter((x) => x.id !== u.id)); toast("success", `Pengguna ${u.fullName} dihapus.`); }} />
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="flex items-center gap-gutter-sm text-body-sm text-dark-on-surface-variant"><Icon name="info" className="text-[16px] text-dark-primary" />{UI_MODE ? "Mode UI: perubahan pengguna, peran, dan izin hanya berlaku sampai halaman dimuat ulang." : "Pembuatan akun dan reset MFA dilakukan lewat dashboard Supabase (sistem tertutup, tanpa sign-up publik)."}</p>
      </div>
      )}
      <Modal open={editing !== null} title={editing?.isNew ? "Tambah Pengguna" : "Ubah Pengguna"} onClose={() => setEditing(null)}>
        {editing && <UserForm u={editing.user} isNew={editing.isNew} self={editing.user.id === selfId} users={list} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}

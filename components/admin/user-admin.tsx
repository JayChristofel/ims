"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { btnPrimary, btnSecondary, Field, FormError, inputCls, FormActions } from "@/components/forms/fields";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { cn } from "@/lib/utils";
import { apiDelete, apiPatch, apiPost } from "@/lib/client-api";
import { CLASSIFICATIONS, CLASSIFICATION_META, FRONTS, FRONT_META, TEAM_CLUSTERS, TEAM_CLUSTER_META, isTeamCluster, type Classification, type Front } from "@/lib/domain";
import { TeamClusterBadge } from "@/components/shared/badges";
import { useAdminUsers } from "@/lib/queries";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { RoleAdmin } from "@/components/admin/role-admin";
import { isAccessManager, type Access, type ManagedUser } from "@/lib/access";
import { useRoles } from "@/components/admin/use-roles";
import { UI_MODE } from "@/lib/mock-api";
import { EmptyState } from "@/components/ui/empty-state";
import { UserFilters } from "@/components/admin/user-filters";
import { DEFAULT_USER_QUERY, FILTER_KEYS, PAGE_SIZES, pageList, queryUsers, type UserQuery, type UserSortKey } from "@/lib/user-table";
import { useAccessStore } from "@/stores/access-store";

const emptyUser = (): ManagedUser => ({ id: crypto.randomUUID(), email: "", fullName: "", role: "", clearance: "biasa", frontAccess: [], unit: null, isActive: true, pending: false, teamCluster: null });

function UserForm({ u, isNew, self, users, onDone }: { u: ManagedUser; isNew: boolean; self: boolean; users: ManagedUser[]; onDone: () => void }) {
  const qc = useQueryClient();
  const { roles } = useRoles();
  const setUsers = useAccessStore((s) => s.setUsers);
  const [error, setError] = useState<string | null>(null);
  const m = useMutation({
    meta: { success: isNew ? "Pengguna ditambahkan." : u.pending ? "Data pendaftar disimpan." : "Perubahan pengguna disimpan." },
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
      if (isNew) {
        const password = String(fd.get("password") ?? "");
        if (password !== String(fd.get("confirm") ?? "")) throw new Error("Konfirmasi kata sandi tidak sama.");
        await apiPost("/api/admin/users", { ...next, email: String(fd.get("email") ?? "").trim().toLowerCase(), password });
        return;
      }
      await apiPatch(`/api/admin/users/${u.id}`, next);
    },
    onSuccess: async () => { if (!UI_MODE) await qc.invalidateQueries({ queryKey: ["admin-users"] }); onDone(); },
    onError: (e: Error) => setError(e.message),
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); setError(null); m.mutate(new FormData(e.currentTarget)); }} className="flex flex-col gap-gutter-md">
      {isNew ? (
        <>
          <Field label="Email"><input name="email" type="email" required maxLength={160} autoComplete="off" className={inputCls} /></Field>
          {!UI_MODE && (
            <div className="grid gap-gutter-md sm:grid-cols-2">
              <Field label="Kata Sandi Awal" hint="Min. 12 karakter: huruf besar, huruf kecil, angka, simbol. Sampaikan ke pengguna lewat jalur aman.">
                <input name="password" type="password" required minLength={12} maxLength={256} autoComplete="new-password" className={inputCls} />
              </Field>
              <Field label="Ulangi Kata Sandi"><input name="confirm" type="password" required maxLength={256} autoComplete="new-password" className={inputCls} /></Field>
            </div>
          )}
        </>
      ) : <p className="break-all font-mono text-mono-sm text-dark-on-surface-variant">{u.email ?? u.id}</p>}
      <Field label="Nama Lengkap"><input name="fullName" required maxLength={120} defaultValue={u.fullName} className={inputCls} /></Field>
      <div className="grid grid-cols-2 gap-gutter-md">
        <Field label="Peran">
          <select name="role" defaultValue={u.role} disabled={self} required className={inputCls}>
            {!u.role && <option value="" disabled>— Pilih peran —</option>}
            {roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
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
        <input type="checkbox" name="isActive" defaultChecked={u.isActive || u.pending} disabled={self} className="h-4 w-4 accent-[var(--color-dark-primary)]" /> Akun aktif
      </label>
      {u.pending && <p className="text-body-sm text-dark-on-surface-variant">Pastikan identitas dan tim pendaftar benar, lalu atur peran, clearance, dan akses front. Pengguna bisa masuk setelah disimpan dengan “Akun aktif” tercentang.</p>}
      {self && <input type="hidden" name="isActive" value="on" />}
      <FormError message={error} />
      <FormActions>
        <button type="button" onClick={onDone} className={btnSecondary}>Batal</button>
        <button type="submit" disabled={m.isPending} className={btnPrimary}>{m.isPending ? "Menyimpan…" : u.pending ? "Simpan Persetujuan" : "Simpan"}</button>
      </FormActions>
    </form>
  );
}

type Tab = "users" | "roles";

function SortTh({ k, label, q, onSort }: { k: UserSortKey; label: string; q: UserQuery; onSort: (k: UserSortKey) => void }) {
  const active = q.sort === k;
  return (
    <th scope="col" aria-sort={active ? (q.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => onSort(k)} className={cn("inline-flex items-center gap-1 rounded uppercase transition-colors [font:inherit] [letter-spacing:inherit] hover:text-dark-on-surface", active && "text-dark-primary")}>
        {label}
        <Icon name={active ? (q.dir === "asc" ? "arrow_upward" : "arrow_downward") : "unfold_more"} className="text-[14px]" />
        <span className="sr-only">{active ? `, diurutkan ${q.dir === "asc" ? "naik" : "turun"}` : ", klik untuk mengurutkan"}</span>
      </button>
    </th>
  );
}

const selectCls = cn(inputCls, "h-9 w-auto min-w-0 py-0 text-body-sm");

export function UserAdmin({ selfId, me }: { selfId: string; me: Access }) {
  const permissions = me.permissions;
  const query = useAdminUsers();
  const { users: edited, setUsers } = useAccessStore();
  const { roles } = useRoles();
  const can = (a: "create" | "edit" | "delete") => permissions.includes(`users.${a}`);
  const [tab, setTab] = useState<Tab>("users");
  const [editing, setEditing] = useState<{ user: ManagedUser; isNew: boolean } | null>(null);
  const [uq, setUq] = useState<UserQuery>(DEFAULT_USER_QUERY);
  /** Ubah filter/pencarian: selalu kembali ke halaman 1. */
  const setFilter = (patch: Partial<UserQuery>) => setUq((q) => ({ ...q, ...patch, page: 1 }));
  const onSort = (k: UserSortKey) => setUq((q) => ({ ...q, sort: k, dir: q.sort === k && q.dir === "asc" ? "desc" : "asc", page: 1 }));
  const all: ManagedUser[] = edited ?? query.data ?? [];
  const pendingCount = all.filter((u) => u.pending).length;
  // Pendaftar yang menunggu tampil paling atas.
  const list = [...all].sort((a, b) => Number(b.pending) - Number(a.pending));
  const qc = useQueryClient();
  const del = useMutation({
    meta: { success: (v: unknown) => { const u = v as ManagedUser; return u.pending ? `Pendaftaran ${u.fullName} ditolak.` : `Pengguna ${u.fullName} dihapus.`; }, errorToast: true },
    mutationFn: async (u: ManagedUser) => {
      if (UI_MODE) return void setUsers(list.filter((x) => x.id !== u.id));
      await apiDelete(`/api/admin/users/${u.id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-users"] }),
  });
  const confirmDelete = (u: ManagedUser) =>
    window.confirm(u.pending ? `Tolak pendaftaran ${u.fullName}? Akunnya akan dihapus.` : `Hapus permanen pengguna ${u.fullName}?\n\nPengguna yang sudah pernah membuat data tidak dapat dihapus; nonaktifkan saja akunnya.`) && del.mutate(u);
  const roleLabel = (id: string) => roles.find((r) => r.id === id)?.label ?? id;
  const managerIds = new Set(roles.filter(isAccessManager).map((r) => r.id));
  const view = queryUsers(list, uq, roleLabel);
  const filtering = FILTER_KEYS.some((k) => uq[k] !== DEFAULT_USER_QUERY[k]);
  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <Tabs label="Bagian manajemen" tabs={[{ id: "users", label: "Pengguna", icon: "group" }, { id: "roles", label: "Peran & Izin", icon: "shield_person" }]} value={tab} onChange={setTab} />
        {can("create") && tab === "users" && (
          <button type="button" disabled={!query.data} onClick={() => setEditing({ user: emptyUser(), isNew: true })} className={cn(btnPrimary, "w-full sm:w-auto")}><Icon name="person_add" className="text-[18px]" />Tambah Pengguna</button>
        )}
      </div>
      {tab === "roles" ? (
        <div role="tabpanel" id="tabpanel-roles" aria-labelledby="tab-roles"><RoleAdmin users={list} me={me} /></div>
      ) : (
      <div role="tabpanel" id="tabpanel-users" aria-labelledby="tab-users" className="flex flex-col gap-gutter-lg">
      {query.data && (
        <div className="grid grid-cols-2 gap-gutter-lg md:grid-cols-4">
          {[
            { l: "Total Pengguna", v: list.length, icon: "group" },
            { l: "Aktif", v: list.filter((u) => u.isActive).length, icon: "verified_user" },
            { l: "Pengelola Akses", v: list.filter((u) => u.isActive && managerIds.has(u.role)).length, icon: "shield_person" },
            { l: "Clearance Lvl 4", v: list.filter((u) => CLASSIFICATION_META[u.clearance].level === 4).length, icon: "encrypted" },
          ].map((c) => (
            <div key={c.l} className="surface flex items-center gap-gutter-md p-gutter-lg">
              <span className="icon-tile h-10 w-10" aria-hidden="true"><Icon name={c.icon} className="text-[20px]" /></span>
              <span className="flex flex-col"><span className="font-display text-[24px] font-semibold tabular-nums text-dark-on-surface">{c.v}</span><span className="eyebrow !text-[9.5px]">{c.l}</span></span>
            </div>
          ))}
        </div>
      )}
      {pendingCount > 0 && (
        <p role="status" className="flex items-center gap-gutter-sm rounded-xl border border-amber-400/30 bg-amber-500/10 px-gutter-md py-gutter-sm text-body-sm text-amber-100">
          <Icon name="hourglass_top" className="text-[20px]" />{pendingCount} pendaftar menunggu persetujuan.
        </p>
      )}
      {query.isPending ? <Skeleton className="h-64" /> : query.isError ? <p role="alert" className="text-body-sm text-red-300">{query.error.message}</p> : (
        <div className="surface flex flex-col">
          <UserFilters q={uq} roles={roles} onChange={setFilter} onReset={() => setUq((q) => ({ ...DEFAULT_USER_QUERY, sort: q.sort, dir: q.dir, pageSize: q.pageSize }))} />
          {view.total === 0 ? (
            <EmptyState icon="person_search" title="Tidak ada pengguna yang cocok" description={filtering ? "Ubah kata kunci atau saringan." : "Belum ada pengguna."} />
          ) : (
          <div className="overflow-x-auto">
          <table className="data-table min-w-[820px]">
            <caption className="sr-only">Daftar pengguna sistem, halaman {view.page} dari {view.pages}</caption>
            <thead>
              <tr>
                <SortTh k="name" label="Pengguna" q={uq} onSort={onSort} />
                <SortTh k="role" label="Peran" q={uq} onSort={onSort} />
                <SortTh k="team" label="Tim" q={uq} onSort={onSort} />
                <SortTh k="clearance" label="Clearance" q={uq} onSort={onSort} />
                <th scope="col">Front</th>
                <SortTh k="status" label="Status" q={uq} onSort={onSort} />
                <th scope="col"><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {view.rows.map((u) => (
                <tr key={u.id} className={cn(!u.isActive && !u.pending && "opacity-60")}>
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
                  <td><span className={cn("inline-flex h-5 items-center whitespace-nowrap rounded-full border px-2 font-label text-[10.5px] leading-none tracking-[0.04em]", managerIds.has(u.role) ? "border-cyan-300/30 bg-cyan-400/10 text-cyan-100" : "border-white/10 bg-white/[0.03] text-dark-on-surface")}>{u.role ? roleLabel(u.role) : "Belum ada peran"}</span></td>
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
                  <td>{u.pending ? <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-amber-200"><span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />Menunggu</span> : u.isActive ? <span className="inline-flex items-center gap-1.5 text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" aria-hidden="true" />Aktif</span> : <span className="inline-flex items-center gap-1.5 text-red-300"><span className="h-1.5 w-1.5 rounded-full bg-red-400" aria-hidden="true" />Nonaktif</span>}</td>
                  <td>
                    <span className="flex justify-end gap-gutter-xs">
                      {can("edit") && <button type="button" onClick={() => setEditing({ user: u, isNew: false })} className={cn(btnSecondary, "h-8 px-3 py-0")}><Icon name={u.pending ? "how_to_reg" : "edit"} className="text-[16px]" />{u.pending ? "Tinjau" : "Ubah"}</button>}
                      {can("delete") && u.id !== selfId && (
                        <IconButton icon={u.pending ? "person_remove" : "delete"} label={u.pending ? `Tolak ${u.fullName}` : `Hapus ${u.fullName}`} disabled={del.isPending} iconClassName="text-[18px]" className="h-8 w-8 hover:!bg-red-500/10 hover:!text-red-200" onClick={() => confirmDelete(u)} />
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          )}
          <nav aria-label="Halaman daftar pengguna" className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-white/[0.07] px-gutter-md py-gutter-sm text-body-sm text-dark-on-surface-variant">
            <span aria-live="polite">
              {view.total ? `Menampilkan ${view.from}–${view.to} dari ${view.total}` : "0 pengguna"}
              {filtering && view.total !== list.length ? ` (disaring dari ${list.length})` : ""}
            </span>
            <span className="flex flex-wrap items-center gap-gutter-sm">
              <label className="flex items-center gap-gutter-xs">
                Per halaman
                <select value={uq.pageSize} onChange={(e) => setUq((q) => ({ ...q, pageSize: Number(e.target.value), page: 1 }))} className={selectCls}>
                  {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              {view.pages > 1 && (
                <span className="flex items-center gap-1">
                  <IconButton icon="chevron_left" label="Halaman sebelumnya" disabled={view.page <= 1} className="h-8 w-8" onClick={() => setUq((q) => ({ ...q, page: view.page - 1 }))} />
                  {pageList(view.page, view.pages).map((n, i) =>
                    n === "…" ? <span key={`e${i}`} className="px-1" aria-hidden="true">…</span> : (
                      <button key={n} type="button" aria-current={n === view.page ? "page" : undefined} aria-label={`Halaman ${n}`} onClick={() => setUq((q) => ({ ...q, page: n }))}
                        className={cn("h-8 min-w-8 rounded-lg px-2 font-mono text-[12px] tabular-nums transition-colors", n === view.page ? "bg-cyan-400/15 text-dark-primary" : "hover:bg-white/[0.05]")}>{n}</button>
                    ),
                  )}
                  <IconButton icon="chevron_right" label="Halaman berikutnya" disabled={view.page >= view.pages} className="h-8 w-8" onClick={() => setUq((q) => ({ ...q, page: view.page + 1 }))} />
                </span>
              )}
            </span>
          </nav>
        </div>
      )}
      <p className="flex items-center gap-gutter-sm text-body-sm text-dark-on-surface-variant"><Icon name="info" className="text-[16px] text-dark-primary" />{UI_MODE ? "Mode UI: perubahan pengguna, peran, dan izin hanya berlaku sampai halaman dimuat ulang." : "Pengguna bisa ditambahkan di sini (langsung aktif) atau mendaftar sendiri lewat halaman Daftar lalu disetujui. Pengguna yang sudah pernah membuat data tidak dapat dihapus; nonaktifkan saja. Reset MFA dilakukan lewat dashboard Supabase."}</p>
      </div>
      )}
      <Modal open={editing !== null} title={editing?.isNew ? "Tambah Pengguna" : editing?.user.pending ? "Tinjau Pendaftar" : "Ubah Pengguna"} onClose={() => setEditing(null)}>
        {editing && <UserForm u={editing.user} isNew={editing.isNew} self={editing.user.id === selfId} users={list} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}

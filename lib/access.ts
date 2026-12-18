/** Peran & izin (RBAC kustom). Ditegakkan di API dan di database (RLS: has_perm / has_scope / role_within). */
import { ROLES, ROLE_LABEL, type AdminUserDto, type Role } from "@/lib/domain";

export const ACTIONS = ["view", "create", "edit", "delete", "approve"] as const;
export type Action = (typeof ACTIONS)[number];
export const ACTION_LABEL: Record<Action, string> = { view: "Lihat", create: "Tambah", edit: "Ubah", delete: "Hapus", approve: "Setujui" };

const CRUD = ["view", "create", "edit", "delete"] as const satisfies readonly Action[];

export const MODULES = [
  { id: "dashboard", label: "Dashboard", actions: ["view"] },
  { id: "network", label: "Peta Jaringan", actions: CRUD },
  { id: "movement", label: "Mapping Pergerakan", actions: CRUD },
  { id: "profiling", label: "Anteseden / Profiling", actions: CRUD },
  { id: "reporting", label: "Pelaporan Harian", actions: ACTIONS },
  { id: "incidents", label: "Aksi Gangguan Keamanan", actions: CRUD },
  { id: "bangsit", label: "Bangsit", actions: ["view", "create", "edit", "approve"] },
  { id: "users", label: "Manajemen User", actions: CRUD },
  { id: "audit", label: "Audit Log", actions: ["view"] },
] as const satisfies readonly { id: string; label: string; actions: readonly Action[] }[];

export type ModuleId = (typeof MODULES)[number]["id"];
export type Permission = `${ModuleId}.${Action}`;

export const ALL_PERMISSIONS: Permission[] = MODULES.flatMap((m) => m.actions.map((a) => `${m.id}.${a}` as Permission));

/** Cakupan peran: hak yang tidak terikat satu modul. Ditegakkan RLS (kolom app_roles). */
export const SCOPES = [
  { id: "allFronts", label: "Semua front", hint: "Membaca dan menulis di semua front tanpa harus diberi akses front per pengguna." },
  { id: "crossTeam", label: "Lintas tim", hint: "Melihat butir laporan harian dari semua tim, bukan hanya tim sendiri." },
  { id: "manageAll", label: "Kelola data orang lain", hint: "Mengubah/menghapus data buatan pengguna lain (sesuai izin Ubah/Hapus). Tanpa ini hanya data sendiri." },
] as const;
export type ScopeId = (typeof SCOPES)[number]["id"];
export type Scopes = Record<ScopeId, boolean>;
export const NO_SCOPES: Scopes = { allFronts: false, crossTeam: false, manageAll: false };

export interface RoleDef extends Scopes {
  id: string;
  label: string;
  description: string;
  permissions: Permission[];
}

/** Akses efektif user (peran, izin, cakupan). */
export interface Access extends Scopes {
  roleId: string;
  roleLabel: string;
  permissions: Permission[];
}

/** Pengguna di layar admin. */
export type ManagedUser = AdminUserDto;

const operational = (actions: readonly Action[], skip: readonly ModuleId[] = []) =>
  ALL_PERMISSIONS.filter((p) => {
    const [m, a] = p.split(".") as [ModuleId, Action];
    return m !== "users" && m !== "audit" && !skip.includes(m) && actions.includes(a);
  });

/**
 * Peran awal (hanya titik awal: di database semuanya peran biasa yang bisa diubah/dihapus).
 * Dipakai mode UI dan sebagai jejak migrasi peran lama.
 */
const STARTER: Record<Role, Omit<RoleDef, "id" | "label">> = {
  super_admin: { description: "Akses penuh, termasuk pengguna, peran, dan audit log.", permissions: ALL_PERMISSIONS, allFronts: true, crossTeam: true, manageAll: true },
  commander: { description: "Pimpinan: membaca semua front, menyetujui dan mendistribusikan laporan.", permissions: operational(["view", "approve"]), allFronts: true, crossTeam: true, manageAll: false },
  analyst: { description: "Mengolah data pada front yang ditugaskan.", permissions: operational(CRUD), allFronts: false, crossTeam: true, manageAll: false },
  field_operator: { description: "Pengumpul lapangan: melihat dan menambah data, tanpa Bangsit.", permissions: operational(["view", "create"], ["bangsit"]), allFronts: false, crossTeam: false, manageAll: false },
  viewer: { description: "Hanya membaca.", permissions: operational(["view"]), allFronts: false, crossTeam: false, manageAll: false },
};

export const DEFAULT_ROLES: RoleDef[] = ROLES.map((r) => ({ id: r, label: ROLE_LABEL[r], ...STARTER[r] }));

export const isPermission = (v: string): v is Permission => (ALL_PERMISSIONS as string[]).includes(v);

/** Rapikan daftar izin: buang yang tak dikenal, wajibkan "Lihat" untuk aksi lain, urutkan. */
export function normalizePermissions(perms: readonly string[]): Permission[] {
  const set = new Set(perms.filter(isPermission));
  for (const p of [...set]) if (!set.has(`${p.split(".")[0]}.view` as Permission)) set.delete(p);
  return ALL_PERMISSIONS.filter((p) => set.has(p));
}

/** Urutan tampilan: peran dengan izin terbanyak dulu, lalu nama. */
export const sortRoles = <T extends RoleDef>(roles: T[]): T[] =>
  [...roles].sort((a, b) => b.permissions.length - a.permissions.length || a.label.localeCompare(b.label, "id"));

/** Pengelola akses = peran yang boleh mengubah pengguna & peran. Sistem wajib selalu punya minimal satu yang aktif. */
export const isAccessManager = (r: Pick<RoleDef, "permissions">) => r.permissions.includes("users.view") && r.permissions.includes("users.edit");

/**
 * Anti-eskalasi (sama dengan role_within di database): peran target tidak boleh punya izin atau cakupan
 * yang tidak dimiliki pelaku.
 */
export function withinAccess(actor: Pick<Access, "permissions" | ScopeId>, target: Pick<RoleDef, "permissions" | ScopeId>): boolean {
  return target.permissions.every((p) => actor.permissions.includes(p)) && SCOPES.every((s) => !target[s.id] || actor[s.id]);
}

/** Pola ID peran (sama dengan constraint app_roles_id_slug). */
export const ROLE_ID_RE = /^[a-z0-9][a-z0-9_]{1,39}$/;

/** ID peran terbaca dari namanya, mis. "Analis Junior" → "analis_junior". */
export function roleSlug(label: string): string {
  const s = label
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 34)
    .replace(/_+$/, "");
  return s.length >= 2 ? s : `peran_${s || "baru"}`;
}

export const hasPermission = (perms: readonly Permission[], ...any: Permission[]) => any.some((p) => perms.includes(p));

/** Centang/lepas satu izin. Aksi apa pun butuh "Lihat"; melepas "Lihat" melepas semua aksi modul itu. */
export function togglePermission(current: readonly Permission[], module: ModuleId, action: Action): Permission[] {
  const p: Permission = `${module}.${action}`;
  if (current.includes(p)) return current.filter((x) => (action === "view" ? !x.startsWith(`${module}.`) : x !== p));
  const next = new Set<Permission>([...current, p, `${module}.view`]);
  return ALL_PERMISSIONS.filter((x) => next.has(x));
}

/** Modul pemilik lampiran. intel_entries lintas panel → hanya dibatasi RLS (front + clearance). */
export function attachmentModule(resourceType: string): ModuleId | null {
  return resourceType === "daily_reports" ? "reporting" : resourceType === "entity_profiles" ? "profiling" : null;
}

/** Panel dashboard → modul izin. */
export const PANEL_MODULE = {
  "network-map": "network",
  movement: "movement",
  profiling: "profiling",
  reporting: "reporting",
  "security-incidents": "incidents",
} as const satisfies Record<string, ModuleId>;

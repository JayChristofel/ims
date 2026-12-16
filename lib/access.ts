/** Peran & izin (RBAC). Bawaan mengikuti aturan RLS di supabase/migrations. */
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

export interface RoleDef {
  id: string;
  label: string;
  description: string;
  permissions: Permission[];
  /** Peran bawaan tidak bisa dihapus. */
  system: boolean;
}

/** Pengguna di layar admin: peran boleh berupa peran buatan, bukan hanya enum bawaan. */
export type ManagedUser = Omit<AdminUserDto, "role"> & { role: string };

const operational = (actions: readonly Action[], skip: readonly ModuleId[] = []) =>
  ALL_PERMISSIONS.filter((p) => {
    const [m, a] = p.split(".") as [ModuleId, Action];
    return m !== "users" && m !== "audit" && !skip.includes(m) && actions.includes(a);
  });

const BUILT_IN: Record<Role, Pick<RoleDef, "description" | "permissions">> = {
  super_admin: { description: "Akses penuh, termasuk pengguna, peran, dan audit log.", permissions: ALL_PERMISSIONS },
  commander: { description: "Pimpinan: membaca semua front, menyetujui dan mendistribusikan laporan.", permissions: operational(["view", "approve"]) },
  analyst: { description: "Mengolah data pada front yang ditugaskan.", permissions: operational(CRUD) },
  field_operator: { description: "Pengumpul lapangan: melihat dan menambah data, tanpa Bangsit.", permissions: operational(["view", "create"], ["bangsit"]) },
  viewer: { description: "Hanya membaca.", permissions: operational(["view"]) },
};

export const DEFAULT_ROLES: RoleDef[] = ROLES.map((r) => ({ id: r, label: ROLE_LABEL[r], system: true, ...BUILT_IN[r] }));

/** Centang/lepas satu izin. Aksi apa pun butuh "Lihat"; melepas "Lihat" melepas semua aksi modul itu. */
export function togglePermission(current: readonly Permission[], module: ModuleId, action: Action): Permission[] {
  const p: Permission = `${module}.${action}`;
  if (current.includes(p)) return current.filter((x) => (action === "view" ? !x.startsWith(`${module}.`) : x !== p));
  const next = new Set<Permission>([...current, p, `${module}.view`]);
  return ALL_PERMISSIONS.filter((x) => next.has(x));
}

import { create } from "zustand";
import { DEFAULT_ROLES, type ManagedUser, type RoleDef } from "@/lib/access";

/**
 * Pengguna & peran untuk mode UI: hanya di memori browser (hilang saat halaman dimuat ulang).
 * `users === null` berarti belum ada perubahan — pakai data dari query.
 */
interface AccessState {
  users: ManagedUser[] | null;
  roles: RoleDef[];
  setUsers: (users: ManagedUser[]) => void;
  saveRole: (role: RoleDef) => void;
  removeRole: (id: string) => void;
}

export const useAccessStore = create<AccessState>((set) => ({
  users: null,
  roles: DEFAULT_ROLES,
  setUsers: (users) => set({ users }),
  saveRole: (role) => set((s) => ({ roles: s.roles.some((r) => r.id === role.id) ? s.roles.map((r) => (r.id === role.id ? role : r)) : [...s.roles, role] })),
  removeRole: (id) => set((s) => ({ roles: s.roles.filter((r) => r.id !== id || r.system) })),
}));

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_ROLES, type RoleDef, type Scopes } from "@/lib/access";
import { apiDelete, apiPatch, apiPost } from "@/lib/client-api";
import { UI_MODE } from "@/lib/mock-api";
import { useAccessStore } from "@/stores/access-store";

export type RoleWithMembers = RoleDef & { members?: number };

/** Daftar peran dari database, atau dari memori browser di mode UI. */
export function useRoles() {
  const local = useAccessStore((s) => s.roles);
  const q = useQuery({
    queryKey: ["admin-roles"],
    enabled: !UI_MODE,
    queryFn: async () => {
      const res = await fetch("/api/admin/roles", { headers: { Accept: "application/json" } });
      const body = (await res.json().catch(() => null)) as RoleWithMembers[] | { error?: string } | null;
      if (!res.ok) throw new Error((body as { error?: string } | null)?.error ?? `Permintaan gagal (${res.status})`);
      return body as RoleWithMembers[];
    },
  });
  if (UI_MODE) return { roles: local as RoleWithMembers[], isPending: false, error: null as Error | null };
  return { roles: q.data ?? (DEFAULT_ROLES as RoleWithMembers[]), isPending: q.isPending, error: q.error };
}

export interface RoleInput extends Scopes {
  label: string;
  description: string;
  permissions: string[];
}

/** Simpan/hapus peran. Di mode UI hanya mengubah memori browser. */
export function useRoleMutations() {
  const qc = useQueryClient();
  const { saveRole, removeRole } = useAccessStore();
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["admin-roles"] }), qc.invalidateQueries({ queryKey: ["admin-users"] })]);
  const create = useMutation({
    meta: { errorToast: true },
    mutationFn: async (v: RoleInput): Promise<string> => {
      if (UI_MODE) {
        const id = crypto.randomUUID();
        saveRole({ id, ...v, permissions: v.permissions as RoleDef["permissions"] });
        return id;
      }
      return (await apiPost<{ id: string }>("/api/admin/roles", v)).id;
    },
    onSuccess: refresh,
  });
  const update = useMutation({
    meta: { errorToast: true },
    mutationFn: async ({ role, patch }: { role: RoleDef; patch: Partial<RoleInput> }) => {
      if (UI_MODE) return void saveRole({ ...role, ...patch, permissions: (patch.permissions ?? role.permissions) as RoleDef["permissions"] });
      await apiPatch(`/api/admin/roles/${role.id}`, patch);
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    meta: { errorToast: true },
    mutationFn: async (role: RoleDef) => {
      if (UI_MODE) return void removeRole(role.id);
      await apiDelete(`/api/admin/roles/${role.id}`);
    },
    onSuccess: refresh,
  });
  return { create, update, remove };
}

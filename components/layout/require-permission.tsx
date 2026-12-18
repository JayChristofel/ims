import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { hasPermission, type Permission } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth/user";

/** Tampilkan isi hanya bila peran user punya salah satu izin. Wajib di dalam DashboardFrame (Suspense). */
export async function RequirePermission({ perm, children }: { perm: Permission | Permission[]; children: ReactNode }) {
  const user = await getCurrentUser();
  if (hasPermission(user.permissions, ...[perm].flat())) return children;
  return (
    <div role="status" className="surface flex items-center gap-gutter-md p-gutter-lg text-body-sm text-dark-on-surface-variant">
      <Icon name="lock" className="text-[20px] text-dark-primary" />
      Peran {user.roleLabel} tidak memiliki izin membuka halaman ini. Gunakan menu di samping, atau hubungi administrator.
    </div>
  );
}

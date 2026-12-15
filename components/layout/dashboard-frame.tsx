import { Suspense, type ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ShellSkeleton } from "@/components/shared/skeleton";
import { getCurrentUser } from "@/lib/auth/user";
import { isUiPreview } from "@/lib/preview";

/** Shell dashboard (TopBar, FrontTabs, Sidebar) — dipakai oleh `/` dan semua rute `/dashboard/*`. */
export function DashboardFrame({ children }: { children: ReactNode }) {
  // Pembacaan sesi = data request-time → harus di dalam <Suspense> (Cache Components).
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  return (
    <DashboardShell user={user} preview={isUiPreview()}>
      {children}
    </DashboardShell>
  );
}

import { Suspense, type ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ShellSkeleton } from "@/components/shared/skeleton";
import { getCurrentUser } from "@/lib/auth/user";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  // Pembacaan sesi = data request-time → harus di dalam <Suspense> (Cache Components).
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  return <DashboardShell user={user}>{children}</DashboardShell>;
}

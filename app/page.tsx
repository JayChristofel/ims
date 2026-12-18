import type { Metadata } from "next";
import { DashboardFrame } from "@/components/layout/dashboard-frame";
import { Dashboard } from "@/components/panels/dashboard";
import { RequirePermission } from "@/components/layout/require-permission";

export const metadata: Metadata = { title: "Dashboard" };

// "/" adalah Dashboard (ringkasan lintas modul). proxy.ts mengarahkan user yang belum login ke /login.
export default function Home() {
  return (
    <DashboardFrame>
      <RequirePermission perm="dashboard.view">
        <Dashboard />
      </RequirePermission>
    </DashboardFrame>
  );
}

import type { Metadata } from "next";
import { DashboardFrame } from "@/components/layout/dashboard-frame";
import { Overview } from "@/components/panels/overview";

export const metadata: Metadata = { title: "Overview" };

// "/" adalah dashboard (Overview). proxy.ts mengarahkan user yang belum login ke /login.
export default function Home() {
  return (
    <DashboardFrame>
      <Overview />
    </DashboardFrame>
  );
}

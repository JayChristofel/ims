"use client";

import type { ReactNode } from "react";
import type { CurrentUser } from "@/lib/domain";
import { FrontTabs } from "./front-tabs";
import { Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";

export function DashboardShell({ user, children }: { user: CurrentUser; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <TopBar user={user} />
      <FrontTabs user={user} />
      <div className="flex flex-1">
        <Sidebar user={user} />
        <main className="flex min-w-0 flex-1 flex-col gap-gutter-xl p-page-margin">{children}</main>
      </div>
    </div>
  );
}

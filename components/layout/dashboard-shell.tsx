"use client";

import type { ReactNode } from "react";
import type { CurrentUser } from "@/lib/domain";
import { FrontTabs } from "./front-tabs";
import { Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";

export function DashboardShell({ user, preview = false, children }: { user: CurrentUser; preview?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      {preview && (
        <div role="status" className="flex items-center justify-center gap-gutter-sm bg-dark-clandestine-container px-gutter-md py-gutter-xs font-mono text-mono-sm text-dark-on-clandestine-container">
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">visibility</span>
          PRATINJAU UI — tanpa login &amp; database, data fiktif, perubahan tidak disimpan
        </div>
      )}
      <TopBar user={user} />
      <FrontTabs user={user} />
      <div className="flex flex-1">
        <Sidebar user={user} />
        <main className="flex min-w-0 flex-1 flex-col gap-gutter-xl p-page-margin">{children}</main>
      </div>
    </div>
  );
}

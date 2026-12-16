"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { TargetBanner } from "@/components/targets/target-banner";
import type { CurrentUser } from "@/lib/domain";
import { FrontTabs } from "./front-tabs";
import { Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";

export function DashboardShell({ user, preview = false, children }: { user: CurrentUser; preview?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <TopBar user={user} />
      <div className="flex flex-1">
        <Sidebar user={user} />
        <main className="flex min-w-0 flex-1 flex-col gap-gutter-lg px-gutter-md pb-section pt-gutter-lg sm:px-gutter-lg lg:gap-gutter-xl lg:px-gutter-xl print:gap-0 print:p-0">
          <div className="flex flex-col gap-gutter-sm print:hidden">
            {preview && (
              <div role="status" className="flex items-center gap-gutter-sm self-start rounded-full border border-amber-400/25 bg-amber-500/[0.08] px-3 py-1 font-mono text-[10.5px] tracking-[0.1em] text-amber-200">
                <Icon name="science" className="text-[16px]" />
                <span>
                  MODE UI · data fiktif<span className="hidden sm:inline">, tanpa login &amp; database, perubahan tidak disimpan</span>
                </span>
              </div>
            )}
            <FrontTabs user={user} />
            <TargetBanner />
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

"use client";

import { useState, type ReactNode } from "react";
import { mockDownload, UI_MODE } from "@/lib/mock-api";

/**
 * Tautan unduhan berkas dari Route Handler. Di mode UI berkas dibuat langsung di browser dari data fiktif,
 * jadi tidak ada permintaan ke server API.
 */
export function DownloadLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!UI_MODE) return <a href={href} className={className}>{children}</a>;
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      title={error ?? undefined}
      onClick={async () => {
        setBusy(true);
        setError(null);
        try {
          await mockDownload(href);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Unduhan gagal.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
    </button>
  );
}

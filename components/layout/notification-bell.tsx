"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { apiPost } from "@/lib/client-api";
import { useNotifications } from "@/lib/queries";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const q = useNotifications();
  const unread = q.data?.filter((n) => !n.readAt) ?? [];
  const mark = useMutation({
    mutationFn: (ids: string[]) => apiPost("/api/notifications", { ids }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true"
        aria-label={`Notifikasi${unread.length ? `, ${unread.length} belum dibaca` : ""}`}
        className="relative inline-flex h-8 w-8 items-center justify-center rounded border border-dark-outline-variant bg-dark-surface-container text-dark-on-surface-variant hover:text-dark-on-surface">
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">notifications</span>
        {unread.length > 0 && <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-dark-error px-1 text-center font-mono text-[10px] leading-4 text-dark-on-error">{unread.length}</span>}
      </button>
      {open && (
        <div role="region" aria-label="Daftar notifikasi" className="absolute right-0 top-10 z-40 w-80 rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-sm shadow-lg">
          <div className="flex items-center justify-between px-gutter-sm py-gutter-xs">
            <span className="font-label text-label-lg text-dark-on-surface">Notifikasi</span>
            {unread.length > 0 && <button type="button" onClick={() => mark.mutate(unread.map((n) => n.id))} className="font-label text-label-sm text-dark-primary hover:underline">Tandai semua dibaca</button>}
          </div>
          <ul className="flex max-h-80 flex-col gap-gutter-xs overflow-y-auto">
            {q.data?.length === 0 && <li className="px-gutter-sm py-gutter-md text-body-sm text-dark-on-surface-variant">Tidak ada notifikasi.</li>}
            {q.data?.map((n) => (
              <li key={n.id}>
                <Link href={n.link ?? "/"} onClick={() => { setOpen(false); if (!n.readAt) mark.mutate([n.id]); }}
                  className={`block rounded px-gutter-sm py-gutter-sm hover:bg-dark-surface-container-high ${n.readAt ? "opacity-70" : ""}`}>
                  <span className="block text-body-sm text-dark-on-surface">{n.title}</span>
                  <time className="font-mono text-mono-sm text-dark-on-surface-variant">{new Date(n.createdAt).toLocaleString("id-ID")}</time>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

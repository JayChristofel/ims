"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { apiPost } from "@/lib/client-api";
import { useNotifications } from "@/lib/queries";
import { Icon } from "@/components/ui/icon";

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
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-dark-on-surface-variant transition-colors hover:bg-white/[0.08] hover:text-dark-on-surface">
        <Icon name="notifications" className="text-[20px]" />
        {unread.length > 0 && <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-gradient-to-b from-rose-400 to-red-600 px-1 text-center font-mono text-[10px] font-bold leading-[18px] text-white shadow-[0_0_12px_rgba(244,63,94,0.6)]">{unread.length}</span>}
      </button>
      {open && (
        <div role="region" aria-label="Daftar notifikasi" className="animate-fade-up fixed inset-x-2 top-[68px] z-40 overflow-hidden sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96 rounded-2xl border border-white/10 bg-[linear-gradient(180deg,rgba(21,29,46,0.98),rgba(9,13,22,0.98))] p-gutter-sm shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl">
          <div className="flex items-center justify-between px-gutter-sm py-gutter-xs">
            <span className="font-display text-[15px] font-semibold text-dark-on-surface">Notifikasi</span>
            {unread.length > 0 && <button type="button" onClick={() => mark.mutate(unread.map((n) => n.id))} className="font-label text-label-sm text-dark-primary hover:underline">Tandai semua dibaca</button>}
          </div>
          <ul className="flex max-h-[60dvh] flex-col sm:max-h-80 gap-gutter-xs overflow-y-auto">
            {q.data?.length === 0 && <li className="px-gutter-sm py-gutter-md text-body-sm text-dark-on-surface-variant">Tidak ada notifikasi.</li>}
            {q.data?.map((n) => (
              <li key={n.id}>
                <Link href={n.link ?? "/"} onClick={() => { setOpen(false); if (!n.readAt) mark.mutate([n.id]); }}
                  className={`flex gap-gutter-sm rounded-xl px-gutter-sm py-gutter-sm transition-colors hover:bg-white/[0.05] ${n.readAt ? "opacity-60" : ""}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? "bg-white/20" : "bg-dark-primary shadow-[0_0_8px_#67e8f9]"}`} aria-hidden="true" />
                  <span className="flex min-w-0 flex-col">
                    <span className="text-body-sm text-dark-on-surface">{n.title}</span>
                    <time className="font-mono text-mono-sm text-dark-on-surface-variant">{new Date(n.createdAt).toLocaleString("id-ID")}</time>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

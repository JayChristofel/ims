"use client";

import type { Classification, Front } from "@/lib/domain";
import { mockWrite, UI_MODE } from "@/lib/mock-api";
import { addSessionFile } from "@/lib/session-store";

export interface AttachmentTarget { resourceType: "daily_reports" | "entity_profiles" | "laphar_items"; resourceId: string; front: Front; classification: Classification }

export async function uploadAttachment(file: File, target: AttachmentTarget): Promise<void> {
  if (UI_MODE) {
    // Profil di mode UI tetap ditolak; media laporan disimpan sementara di memori.
    if (target.resourceType === "entity_profiles") return void (await mockWrite());
    return addSessionFile(target.resourceType, target.resourceId, file, target.classification);
  }
  const fd = new FormData();
  fd.set("file", file);
  for (const [k, v] of Object.entries(target)) fd.set(k, v);
  const res = await fetch("/api/attachments", { method: "POST", body: fd });
  const j = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok) throw new Error(`${file.name}: ${j?.error ?? `unggah gagal (${res.status})`}`);
}

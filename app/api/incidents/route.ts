import type { NextRequest } from "next/server";
import { badRequest, previewWriteBlock } from "@/lib/auth/api";
import { json, notMigrated, readJson, secured } from "@/lib/api";
import { isUiPreview } from "@/lib/preview";
import { previewIncidents } from "@/lib/preview-rev12";
import { incidentCreate, incidentQuery } from "@/lib/validation";

/** Panel 5 — Aksi Gangguan Keamanan (rev 1.2). Tabel security_incidents belum dimigrasikan → mode backend menjawab 501. */
export function GET(request: NextRequest) {
  return secured({}, async () => {
    const q = incidentQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!q.success) return badRequest("Parameter front tidak valid.");
    if (isUiPreview()) return json(previewIncidents(q.data.front));
    return notMigrated();
  });
}

export function POST(request: NextRequest) {
  return secured({}, async () => {
    const parsed = incidentCreate.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    return previewWriteBlock() ?? notMigrated();
  });
}

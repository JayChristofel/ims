import type { NextRequest } from "next/server";
import { badRequest, previewWriteBlock } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { securityIncidents } from "@/drizzle/schema";
import { withRls } from "@/lib/db";
import { listIncidents } from "@/lib/panel-data";
import { isUiPreview } from "@/lib/preview";
import { previewIncidents } from "@/lib/preview-rev12";
import { incidentCreate, incidentQuery } from "@/lib/validation";

/** Panel 5 — Aksi Gangguan Keamanan (rev 1.2). */
export function GET(request: NextRequest) {
  return secured({ perm: "incidents.view" }, async (user) => {
    const q = incidentQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!q.success) return badRequest("Parameter front tidak valid.");
    if (isUiPreview()) return json(previewIncidents(q.data.front));
    return json(await withRls(user.id, (tx) => listIncidents(tx, q.data.front)));
  });
}

export function POST(request: NextRequest) {
  return secured({ perm: "incidents.create" }, async (user) => {
    const parsed = incidentCreate.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const blocked = previewWriteBlock();
    if (blocked) return blocked;
    const [row] = await withRls(user.id, (tx) =>
      tx.insert(securityIncidents).values({ ...parsed.data, occurredAt: new Date(parsed.data.occurredAt), createdBy: user.id }).returning({ id: securityIncidents.id }),
    );
    return json({ id: row.id }, 201);
  });
}

import { and, desc, eq, gte } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { dailyReports, intelEntries } from "@/drizzle/schema";
import { badRequest } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { withRls } from "@/lib/db";
import { SOURCE_META, PANEL_META, type Panel } from "@/lib/domain";
import { isUiPreview, previewReports } from "@/lib/preview";
import { contentKey, toReportDto } from "@/lib/reports";
import { reportCreate, reportQuery } from "@/lib/validation";

const PANEL_BY_DB: Record<string, Panel> = { network_map: "network-map", movement: "movement", profiling: "profiling", reporting: "reporting" };

export function GET(request: NextRequest) {
  return secured({ perm: "reporting.view" }, async (user) => {
    const q = reportQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!q.success) return badRequest("Parameter front tidak valid.");
    if (isUiPreview()) return json(previewReports(q.data.front));
    const rows = await withRls(user.id, (tx) =>
      tx.select().from(dailyReports).where(eq(dailyReports.front, q.data.front)).orderBy(desc(dailyReports.reportDate), desc(dailyReports.createdAt)).limit(200),
    );
    return json(rows.map(toReportDto));
  });
}

/** Buat draft dan isi otomatis dengan highlight intel 24 jam terakhir pada front tsb (hanya yang boleh dibaca user, via RLS). */
export function POST(request: NextRequest) {
  return secured({ write: true, perm: "reporting.create" }, async (user) => {
    const parsed = reportCreate.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const v = parsed.data;

    const id = await withRls(user.id, async (tx) => {
      const since = new Date(Date.now() - 24 * 3_600_000);
      const entries = await tx
        .select({ title: intelEntries.title, source: intelEntries.source, panel: intelEntries.panel, createdAt: intelEntries.createdAt })
        .from(intelEntries)
        .where(and(eq(intelEntries.front, v.front), gte(intelEntries.createdAt, since)))
        .orderBy(desc(intelEntries.createdAt))
        .limit(30);
      const highlights = entries.length
        ? entries
            .map((e, i) => `${i + 1}. [${SOURCE_META[e.source].label}] ${e.title} (${PANEL_META[PANEL_BY_DB[e.panel] ?? "reporting"].short})`)
            .join("\n")
        : "(Tidak ada entri intel baru dalam 24 jam terakhir.)";
      const body = `HIGHLIGHT 24 JAM\n${highlights}\n\nASSESSMENT\n(isi analisis)\n\nREKOMENDASI\n(isi rekomendasi)`;
      const [row] = await tx
        .insert(dailyReports)
        .values({ front: v.front, reportDate: v.reportDate, classification: v.classification, [contentKey(v.front)]: body, createdBy: user.id })
        .returning({ id: dailyReports.id });
      return row.id;
    });
    return json({ id }, 201);
  });
}

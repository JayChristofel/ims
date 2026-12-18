import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getApiUser, unauthorized } from "@/lib/auth/api";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { isUiPreview, previewEntries, previewNetwork, previewWaypoints } from "@/lib/preview";
import {
  FRONTS,
  SOURCES,
  type FrontStats,
  type IntelEntryRow,
  type IntelOverview,
  type Source,
} from "@/lib/domain";

const querySchema = z.object({
  front: z.enum(FRONTS),
  sources: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(",") : [...SOURCES]))
    .pipe(z.array(z.enum(SOURCES)).max(SOURCES.length)),
  // Hilangkan karakter wildcard/escape LIKE & pemisah filter PostgREST dari input user.
  q: z
    .string()
    .max(100)
    .optional()
    .transform((v) => v?.replace(/[%_\\,()]/g, " ").trim() ?? ""),
});

interface RawOverview {
  entries: number;
  entriesLast24h: number;
  nodes: number;
  waypoints: number;
  pendingReports: number;
  bySource: Partial<Record<Source, number>>;
}

export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Parameter tidak valid." }, { status: 400 });
  const { front, sources, q } = parsed.data;

  if (isUiPreview()) {
    const all = previewEntries(front);
    const bySource = Object.fromEntries(SOURCES.map((s) => [s, all.filter((e) => e.source === s).length])) as Record<Source, number>;
    const entries = all.filter((e) => sources.includes(e.source) && (!q || e.title.toLowerCase().includes(q.toLowerCase())));
    const body: IntelOverview = {
      stats: { entries: all.length, entriesLast24h: all.filter((e) => Date.now() - Date.parse(e.created_at) < 86_400_000).length, nodes: previewNetwork(front).nodes.length, waypoints: previewWaypoints(front).length, pendingReports: 2, bySource },
      entries,
    };
    return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
  }

  // Sesi valid + MFA (aal2) — defense-in-depth selain proxy.ts.
  const user = await getApiUser();
  if (!user) return unauthorized();
  const denied = await requirePermission(user.id, "dashboard.view");
  if (denied) return denied;
  const supabase = await createClient();

  let entriesQuery = supabase
    .from("intel_entries")
    .select("id, panel, front, source, classification, reliability, info_quality, title, created_at")
    .eq("front", front)
    .in("source", sources)
    .order("created_at", { ascending: false })
    .limit(20);
  if (q) entriesQuery = entriesQuery.ilike("title", `%${q}%`);

  const [overview, entries] = await Promise.all([
    supabase.rpc("intel_overview", { p_front: front }).single().overrideTypes<RawOverview, { merge: false }>(),
    entriesQuery.overrideTypes<IntelEntryRow[], { merge: false }>(),
  ]);

  if (overview.error || entries.error || !overview.data || !entries.data) {
    console.error("[api/intel]", overview.error ?? entries.error);
    return NextResponse.json({ error: "Gagal memuat data." }, { status: 500 });
  }

  const raw = overview.data;
  const bySource = Object.fromEntries(SOURCES.map((s) => [s, raw.bySource[s] ?? 0])) as Record<Source, number>;
  const stats: FrontStats = {
    entries: raw.entries,
    entriesLast24h: raw.entriesLast24h,
    nodes: raw.nodes,
    waypoints: raw.waypoints,
    pendingReports: raw.pendingReports,
    bySource,
  };
  const body: IntelOverview = { stats, entries: entries.data };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}

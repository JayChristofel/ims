import { NextResponse } from "next/server";
import { getApiUser, unauthorized } from "@/lib/auth/api";
import { createClient } from "@/lib/supabase/server";
import { isUiPreview } from "@/lib/preview";
import { FRONTS, type Front } from "@/lib/domain";
import { requirePermission } from "@/lib/auth/permissions";

/** Jumlah entri 24 jam terakhir per front (badge pada FrontTabs). */
export async function GET() {
  if (isUiPreview()) return NextResponse.json({ politik: 5, bersenjata: 3, clandestine: 2 }, { headers: { "Cache-Control": "private, no-store" } });

  // Sesi valid + MFA (aal2) — defense-in-depth selain proxy.ts.
  const user = await getApiUser();
  if (!user) return unauthorized();
  const denied = await requirePermission(user.id, "dashboard.view");
  if (denied) return denied;
  const supabase = await createClient();

  const { data, error } = await supabase
    .rpc("intel_front_counts")
    .single()
    .overrideTypes<Partial<Record<Front, number>>, { merge: false }>();
  if (error || !data) {
    console.error("[api/intel/counts]", error);
    return NextResponse.json({ error: "Gagal memuat data." }, { status: 500 });
  }

  const counts = Object.fromEntries(FRONTS.map((f) => [f, data[f] ?? 0])) as Record<Front, number>;
  return NextResponse.json(counts, { headers: { "Cache-Control": "private, no-store" } });
}

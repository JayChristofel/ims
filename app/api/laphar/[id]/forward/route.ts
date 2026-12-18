import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { lapharItems } from "@/drizzle/schema";
import { badRequest, notFoundJson, previewWriteBlock } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { withRls } from "@/lib/db";
import { lapharForward } from "@/lib/validation";

/** Teruskan butir laporan harian ke pimpinan/satuan atas (dasar KPI "diteruskan", dokumen §2.9). */
export function POST(request: NextRequest, ctx: RouteContext<"/api/laphar/[id]/forward">) {
  return secured({ perm: "reporting.approve" }, async (user) => {
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
    const parsed = lapharForward.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const blocked = previewWriteBlock();
    if (blocked) return blocked;
    const res = await withRls(user.id, async (tx) => {
      const [cur] = await tx.select({ status: lapharItems.status }).from(lapharItems).where(eq(lapharItems.id, id));
      if (!cur) return "missing" as const;
      if (cur.status !== "submitted") return "state" as const;
      // RLS + trigger: hanya pimpinan. Trigger mengisi forwarded_by dan status.
      const rows = await tx.update(lapharItems).set({ forwardedAt: new Date(), forwardedTo: parsed.data.forwardedTo }).where(eq(lapharItems.id, id)).returning({ id: lapharItems.id });
      return rows.length ? ("ok" as const) : ("forbidden" as const);
    });
    if (res === "missing") return notFoundJson();
    if (res === "state") return badRequest("Hanya laporan berstatus Terkirim yang dapat diteruskan.");
    if (res === "forbidden") return json({ error: "Hanya pimpinan yang dapat meneruskan laporan." }, 403);
    return json({ id });
  });
}

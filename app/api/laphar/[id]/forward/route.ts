import type { NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, previewWriteBlock } from "@/lib/auth/api";
import { notMigrated, readJson, secured } from "@/lib/api";
import { lapharForward } from "@/lib/validation";

/** Teruskan butir laporan harian ke pimpinan/satuan atas (dasar KPI "diteruskan", dokumen §2.9). */
export function POST(request: NextRequest, ctx: RouteContext<"/api/laphar/[id]/forward">) {
  return secured({}, async () => {
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
    const parsed = lapharForward.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    return previewWriteBlock() ?? notMigrated();
  });
}

import { NextResponse, type NextRequest } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { intelEntries, networkEdges, networkNodes } from "@/drizzle/schema";
import { badRequest, dbErrorResponse, getApiUser, unauthorized, previewWriteBlock } from "@/lib/auth/api";
import { withRls } from "@/lib/db";
import { edgeCreateSchema } from "@/lib/validation";
import { requirePermission } from "@/lib/auth/permissions";

export async function POST(request: NextRequest) {
  const user = await getApiUser();
  if (!user) return unauthorized();
  const denied = await requirePermission(user.id, "network.create");
  if (denied) return denied;
  const blocked = previewWriteBlock();
  if (blocked) return blocked;
  const parsed = edgeCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
  const v = parsed.data;

  try {
    const result = await withRls(user.id, async (tx) => {
      // Kedua ujung harus node pada front yang sama dan terlihat oleh user (RLS) — cegah edge lintas front/bocor.
      const ends = await tx
        .select({ id: networkNodes.id })
        .from(networkNodes)
        .where(and(inArray(networkNodes.id, [v.sourceNode, v.targetNode]), eq(networkNodes.front, v.front)));
      if (ends.length !== 2) return null;

      const [entry] = await tx
        .insert(intelEntries)
        .values({
          panel: "network_map",
          front: v.front,
          source: v.source,
          classification: v.classification,
          reliability: v.reliability,
          infoQuality: v.infoQuality,
          title: `Relasi ${v.edgeType}${v.label ? `: ${v.label}` : ""}`,
          createdBy: user.id,
        })
        .returning({ id: intelEntries.id });
      const [edge] = await tx
        .insert(networkEdges)
        .values({
          front: v.front,
          classification: v.classification,
          sourceNode: v.sourceNode,
          targetNode: v.targetNode,
          edgeType: v.edgeType,
          label: v.label,
          weight: v.weight,
          evidence: v.evidence,
          intelEntryId: entry.id,
          createdBy: user.id,
        })
        .returning({ id: networkEdges.id });
      return edge.id;
    });
    if (!result) return badRequest("Node asal/tujuan tidak ditemukan pada front ini.");
    return NextResponse.json({ id: result }, { status: 201 });
  } catch (err) {
    return dbErrorResponse(err);
  }
}

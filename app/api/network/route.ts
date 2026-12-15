import { NextResponse, type NextRequest } from "next/server";
import { desc, eq } from "drizzle-orm";
import { intelEntries, networkEdges, networkNodes } from "@/drizzle/schema";
import { dbErrorResponse, getApiUser, badRequest, noStore, unauthorized } from "@/lib/auth/api";
import { withRls } from "@/lib/db";
import { isUiPreview, previewNetwork } from "@/lib/preview";
import type { NetworkGraphDto } from "@/lib/domain";
import { frontQuery } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const q = frontQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!q.success) return badRequest("Parameter front tidak valid.");
  const user = await getApiUser();
  if (!user) return unauthorized();

  if (isUiPreview()) return NextResponse.json(previewNetwork(q.data.front), { headers: noStore });

  try {
    const body = await withRls(user.id, async (tx): Promise<NetworkGraphDto> => {
      const nodes = await tx
        .select({
          id: networkNodes.id,
          front: networkNodes.front,
          nodeType: networkNodes.nodeType,
          label: networkNodes.label,
          description: networkNodes.description,
          positionX: networkNodes.positionX,
          positionY: networkNodes.positionY,
          createdAt: networkNodes.createdAt,
          classification: networkNodes.classification,
          source: intelEntries.source,
          reliability: intelEntries.reliability,
          infoQuality: intelEntries.infoQuality,
        })
        .from(networkNodes)
        .innerJoin(intelEntries, eq(networkNodes.intelEntryId, intelEntries.id))
        .where(eq(networkNodes.front, q.data.front))
        .orderBy(desc(networkNodes.createdAt));

      const edges = await tx
        .select({
          id: networkEdges.id,
          front: networkEdges.front,
          sourceNode: networkEdges.sourceNode,
          targetNode: networkEdges.targetNode,
          edgeType: networkEdges.edgeType,
          label: networkEdges.label,
          weight: networkEdges.weight,
          evidence: networkEdges.evidence,
          classification: networkEdges.classification,
          source: intelEntries.source,
          reliability: intelEntries.reliability,
          infoQuality: intelEntries.infoQuality,
        })
        .from(networkEdges)
        .innerJoin(intelEntries, eq(networkEdges.intelEntryId, intelEntries.id))
        .where(eq(networkEdges.front, q.data.front));

      return { nodes: nodes.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() })), edges };
    });
    return NextResponse.json(body, { headers: noStore });
  } catch (err) {
    return dbErrorResponse(err);
  }
}

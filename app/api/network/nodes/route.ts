import { NextResponse, type NextRequest } from "next/server";
import { intelEntries, networkNodes } from "@/drizzle/schema";
import { badRequest, dbErrorResponse, getApiUser, unauthorized, previewWriteBlock } from "@/lib/auth/api";
import { withRls } from "@/lib/db";
import { nodeCreateSchema } from "@/lib/validation";
import { requirePermission } from "@/lib/auth/permissions";

export async function POST(request: NextRequest) {
  const user = await getApiUser();
  if (!user) return unauthorized();
  const denied = await requirePermission(user.id, "network.create");
  if (denied) return denied;
  const blocked = previewWriteBlock();
  if (blocked) return blocked;
  const parsed = nodeCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
  const v = parsed.data;

  try {
    const id = await withRls(user.id, async (tx) => {
      const [entry] = await tx
        .insert(intelEntries)
        .values({
          panel: "network_map",
          front: v.front,
          source: v.source,
          classification: v.classification,
          reliability: v.reliability,
          infoQuality: v.infoQuality,
          title: `Node: ${v.label}`,
          createdBy: user.id,
        })
        .returning({ id: intelEntries.id });
      const [node] = await tx
        .insert(networkNodes)
        .values({
          front: v.front,
          classification: v.classification,
          nodeType: v.nodeType,
          label: v.label,
          description: v.description,
          intelEntryId: entry.id,
          createdBy: user.id,
        })
        .returning({ id: networkNodes.id });
      return node.id;
    });
    return NextResponse.json({ id }, { status: 201 });
  } catch (err) {
    return dbErrorResponse(err);
  }
}

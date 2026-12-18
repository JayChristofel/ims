import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { networkNodes } from "@/drizzle/schema";
import { badRequest, dbErrorResponse, getApiUser, notFoundJson, unauthorized, previewWriteBlock } from "@/lib/auth/api";
import { withRls } from "@/lib/db";
import { nodeUpdateSchema } from "@/lib/validation";
import { requirePermission } from "@/lib/auth/permissions";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/network/nodes/[id]">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
  const user = await getApiUser();
  if (!user) return unauthorized();
  const denied = await requirePermission(user.id, "network.edit");
  if (denied) return denied;
  const blocked = previewWriteBlock();
  if (blocked) return blocked;
  const parsed = nodeUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");

  try {
    const rows = await withRls(user.id, (tx) =>
      tx.update(networkNodes).set(parsed.data).where(eq(networkNodes.id, id)).returning({ id: networkNodes.id }),
    );
    return rows.length ? NextResponse.json({ id }) : notFoundJson();
  } catch (err) {
    return dbErrorResponse(err);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/network/nodes/[id]">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
  const user = await getApiUser();
  if (!user) return unauthorized();
  const denied = await requirePermission(user.id, "network.delete");
  if (denied) return denied;
  const blocked = previewWriteBlock();
  if (blocked) return blocked;

  try {
    const rows = await withRls(user.id, (tx) =>
      tx.delete(networkNodes).where(eq(networkNodes.id, id)).returning({ id: networkNodes.id }),
    );
    return rows.length ? NextResponse.json({ id }) : notFoundJson();
  } catch (err) {
    return dbErrorResponse(err);
  }
}

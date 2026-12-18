import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { movementWaypoints } from "@/drizzle/schema";
import { badRequest, dbErrorResponse, getApiUser, notFoundJson, unauthorized, previewWriteBlock } from "@/lib/auth/api";
import { withRls } from "@/lib/db";
import { requirePermission } from "@/lib/auth/permissions";

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/movement/waypoints/[id]">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return badRequest("ID tidak valid.");
  const user = await getApiUser();
  if (!user) return unauthorized();
  const denied = await requirePermission(user.id, "movement.delete");
  if (denied) return denied;
  const blocked = previewWriteBlock();
  if (blocked) return blocked;

  try {
    const rows = await withRls(user.id, (tx) =>
      tx.delete(movementWaypoints).where(eq(movementWaypoints.id, id)).returning({ id: movementWaypoints.id }),
    );
    return rows.length ? NextResponse.json({ id }) : notFoundJson();
  } catch (err) {
    return dbErrorResponse(err);
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { asc, eq } from "drizzle-orm";
import { intelEntries, movementWaypoints, networkNodes } from "@/drizzle/schema";
import { badRequest, dbErrorResponse, getApiUser, noStore, unauthorized, previewWriteBlock } from "@/lib/auth/api";
import { withRls } from "@/lib/db";
import { isUiPreview, previewWaypoints } from "@/lib/preview";
import type { WaypointDto } from "@/lib/domain";
import { frontQuery, waypointCreateSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const q = frontQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!q.success) return badRequest("Parameter front tidak valid.");
  const user = await getApiUser();
  if (!user) return unauthorized();

  if (isUiPreview()) return NextResponse.json(previewWaypoints(q.data.front), { headers: noStore });

  try {
    const rows = await withRls(user.id, (tx) =>
      tx
        .select({
          id: movementWaypoints.id,
          front: movementWaypoints.front,
          entityId: movementWaypoints.entityId,
          entityLabel: networkNodes.label,
          latitude: movementWaypoints.latitude,
          longitude: movementWaypoints.longitude,
          altitude: movementWaypoints.altitude,
          timestamp: movementWaypoints.timestamp,
          description: movementWaypoints.description,
          evidenceUrl: movementWaypoints.evidenceUrl,
          source: movementWaypoints.source,
          classification: movementWaypoints.classification,
          reliability: intelEntries.reliability,
          infoQuality: intelEntries.infoQuality,
        })
        .from(movementWaypoints)
        .leftJoin(networkNodes, eq(movementWaypoints.entityId, networkNodes.id))
        .leftJoin(intelEntries, eq(movementWaypoints.intelEntryId, intelEntries.id))
        .where(eq(movementWaypoints.front, q.data.front))
        .orderBy(asc(movementWaypoints.timestamp))
        .limit(5000),
    );
    const body: WaypointDto[] = rows.map((r) => ({ ...r, timestamp: r.timestamp.toISOString() }));
    return NextResponse.json(body, { headers: noStore });
  } catch (err) {
    return dbErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  const user = await getApiUser();
  if (!user) return unauthorized();
  const blocked = previewWriteBlock();
  if (blocked) return blocked;
  const parsed = waypointCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
  const v = parsed.data;

  try {
    const id = await withRls(user.id, async (tx) => {
      const [entry] = await tx
        .insert(intelEntries)
        .values({
          panel: "movement",
          front: v.front,
          source: v.source,
          classification: v.classification,
          reliability: v.reliability,
          infoQuality: v.infoQuality,
          title: `Waypoint ${v.latitude.toFixed(4)}, ${v.longitude.toFixed(4)}`,
          content: v.description,
          createdBy: user.id,
        })
        .returning({ id: intelEntries.id });
      const [wp] = await tx
        .insert(movementWaypoints)
        .values({
          front: v.front,
          classification: v.classification,
          entityId: v.entityId,
          latitude: v.latitude,
          longitude: v.longitude,
          altitude: v.altitude,
          timestamp: new Date(v.timestamp),
          description: v.description,
          source: v.source,
          evidenceUrl: v.evidenceUrl,
          intelEntryId: entry.id,
          createdBy: user.id,
        })
        .returning({ id: movementWaypoints.id });
      return wp.id;
    });
    return NextResponse.json({ id }, { status: 201 });
  } catch (err) {
    return dbErrorResponse(err);
  }
}

import { eq, or, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { entityProfiles, movementWaypoints, networkEdges, networkNodes } from "@/drizzle/schema";
import { badRequest, notFoundJson } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { withRls } from "@/lib/db";
import type { ProfileConnection, ProfileDetailDto } from "@/lib/domain";
import { FRONTS } from "@/lib/domain";
import { isUiPreview, previewProfileDetail } from "@/lib/preview";
import { profileBody } from "@/lib/validation";
import { toProfileDto } from "@/lib/profiles";

const idOk = (id: string) => z.uuid().safeParse(id).success;

export function GET(request: NextRequest, ctx: RouteContext<"/api/profiling/[id]">) {
  return secured({ perm: "profiling.view" }, async (user) => {
    const { id } = await ctx.params;
    if (!idOk(id)) return badRequest("ID tidak valid.");
    if (isUiPreview()) {
      for (const f of FRONTS) {
        const d = previewProfileDetail(f, id);
        if (d) return json(d);
      }
      return notFoundJson();
    }
    const detail = await withRls(user.id, async (tx): Promise<ProfileDetailDto | null> => {
      const [p] = await tx.select().from(entityProfiles).where(eq(entityProfiles.id, id));
      if (!p) return null;
      let connections: ProfileConnection[] = [];
      let waypointCount = 0;
      if (p.nodeId) {
        const edges = await tx
          .select()
          .from(networkEdges)
          .where(or(eq(networkEdges.sourceNode, p.nodeId), eq(networkEdges.targetNode, p.nodeId)));
        const otherIds = [...new Set(edges.map((e) => (e.sourceNode === p.nodeId ? e.targetNode : e.sourceNode)))];
        const others = otherIds.length ? await tx.select().from(networkNodes).where(sql`${networkNodes.id} = any(${otherIds})`) : [];
        connections = edges.flatMap((e) => {
          const out = e.sourceNode === p.nodeId;
          const o = others.find((n) => n.id === (out ? e.targetNode : e.sourceNode));
          return o ? [{ nodeId: o.id, label: o.label, nodeType: o.nodeType, edgeType: e.edgeType, direction: out ? ("out" as const) : ("in" as const) }] : [];
        });
        const [{ n }] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(movementWaypoints)
          .where(eq(movementWaypoints.entityId, p.nodeId));
        waypointCount = n;
      }
      return { ...toProfileDto(p), connections, waypointCount };
    });
    return detail ? json(detail) : notFoundJson();
  });
}

export function PATCH(request: NextRequest, ctx: RouteContext<"/api/profiling/[id]">) {
  return secured({ write: true, perm: "profiling.edit" }, async (user) => {
    const { id } = await ctx.params;
    if (!idOk(id)) return badRequest("ID tidak valid.");
    // front tidak boleh dipindah lewat PATCH (menghindari lompat batas akses front).
    const parsed = profileBody.omit({ front: true }).partial().safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    if (Object.keys(parsed.data).length === 0) return badRequest("Tidak ada perubahan.");
    const rows = await withRls(user.id, (tx) =>
      tx.update(entityProfiles).set(parsed.data).where(eq(entityProfiles.id, id)).returning({ id: entityProfiles.id }),
    );
    return rows.length ? json({ id }) : notFoundJson();
  });
}

export function DELETE(request: NextRequest, ctx: RouteContext<"/api/profiling/[id]">) {
  return secured({ write: true, perm: "profiling.delete" }, async (user) => {
    const { id } = await ctx.params;
    if (!idOk(id)) return badRequest("ID tidak valid.");
    const rows = await withRls(user.id, (tx) =>
      tx.delete(entityProfiles).where(eq(entityProfiles.id, id)).returning({ id: entityProfiles.id }),
    );
    return rows.length ? json({ id }) : notFoundJson();
  });
}

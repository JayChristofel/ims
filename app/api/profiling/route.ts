import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { entityProfiles } from "@/drizzle/schema";
import { badRequest } from "@/lib/auth/api";
import { json, likePattern, readJson, secured } from "@/lib/api";
import { withRls } from "@/lib/db";
import { toProfileDto } from "@/lib/profiles";
import { isUiPreview, previewProfiles } from "@/lib/preview";
import { profileBody, profileQuery } from "@/lib/validation";

export function GET(request: NextRequest) {
  return secured({ perm: "profiling.view" }, async (user) => {
    const q = profileQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!q.success) return badRequest("Parameter tidak valid.");
    const { front, q: text, threat } = q.data;

    if (isUiPreview()) {
      const t = text?.toLowerCase();
      return json(previewProfiles(front).filter((p) => (!threat || p.threatLevel === threat) && (!t || p.fullName.toLowerCase().includes(t) || p.aliases.some((a) => a.toLowerCase().includes(t)))));
    }

    const rows = await withRls(user.id, (tx) =>
      tx
        .select()
        .from(entityProfiles)
        .where(
          and(
            eq(entityProfiles.front, front),
            threat ? eq(entityProfiles.threatLevel, threat) : undefined,
            text
              ? or(
                  ilike(entityProfiles.fullName, likePattern(text)),
                  sql`exists (select 1 from unnest(${entityProfiles.aliases}) a where a ilike ${likePattern(text)})`,
                  sql`exists (select 1 from unnest(${entityProfiles.tags}) t where t ilike ${likePattern(text)})`,
                )
              : undefined,
          ),
        )
        .orderBy(desc(entityProfiles.updatedAt))
        .limit(500),
    );
    return json(rows.map(toProfileDto));
  });
}

export function POST(request: NextRequest) {
  return secured({ write: true, perm: "profiling.create" }, async (user) => {
    const parsed = profileBody.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const v = parsed.data;
    const [row] = await withRls(user.id, (tx) =>
      tx
        .insert(entityProfiles)
        .values({
          front: v.front,
          classification: v.classification,
          fullName: v.fullName,
          aliases: v.aliases,
          bio: v.bio,
          threatLevel: v.threatLevel,
          affiliations: v.affiliations,
          timeline: v.timeline,
          tags: v.tags,
          nodeId: v.nodeId,
          photoUrl: v.photoUrl ?? null,
          createdBy: user.id,
        })
        .returning({ id: entityProfiles.id }),
    );
    return json({ id: row.id }, 201);
  });
}

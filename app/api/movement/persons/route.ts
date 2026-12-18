import type { NextRequest } from "next/server";
import { entityProfiles, intelEntries, networkNodes } from "@/drizzle/schema";
import { badRequest, previewWriteBlock } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { withRls } from "@/lib/db";
import { NEEDS_COMPLETION_TAG } from "@/lib/domain";
import { personQuick } from "@/lib/validation";

/**
 * "Tambah Orang Baru" dari Mapping Pergerakan (rev 1.3): node person + profil ringkas dalam satu transaksi,
 * sehingga orang langsung muncul di Profiling & Peta Jaringan. Penanda "perlu dilengkapi" disimpan sebagai tag
 * sampai kolom entity_profiles.needs_completion dimigrasikan.
 */
export function POST(request: NextRequest) {
  return secured({ perm: "movement.create" }, async (user) => {
    const parsed = personQuick.safeParse(await readJson(request));
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Input tidak valid.");
    const blocked = previewWriteBlock();
    if (blocked) return blocked;
    const v = parsed.data;

    const ids = await withRls(user.id, async (tx) => {
      const [entry] = await tx
        .insert(intelEntries)
        .values({
          panel: "movement",
          front: v.front,
          source: v.source,
          classification: v.classification,
          reliability: v.reliability,
          infoQuality: v.infoQuality,
          title: `Orang baru (Mapping Pergerakan): ${v.fullName}`,
          createdBy: user.id,
        })
        .returning({ id: intelEntries.id });
      const [node] = await tx
        .insert(networkNodes)
        .values({ front: v.front, classification: v.classification, nodeType: "person", label: v.fullName, intelEntryId: entry.id, createdBy: user.id })
        .returning({ id: networkNodes.id });
      const [profile] = await tx
        .insert(entityProfiles)
        .values({
          front: v.front,
          classification: v.classification,
          fullName: v.fullName,
          aliases: v.aliases,
          threatLevel: v.threatLevel,
          photoUrl: v.photoUrl ?? null,
          tags: [NEEDS_COMPLETION_TAG],
          nodeId: node.id,
          createdBy: user.id,
        })
        .returning({ id: entityProfiles.id });
      return { nodeId: node.id, profileId: profile.id };
    });
    return json(ids, 201);
  });
}

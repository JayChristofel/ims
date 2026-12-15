import "server-only";
import type { entityProfiles } from "@/drizzle/schema";
import type { ProfileAffiliation, ProfileDto, ProfileTimelineItem } from "@/lib/domain";

export const toProfileDto = (r: typeof entityProfiles.$inferSelect): ProfileDto => ({
  id: r.id,
  nodeId: r.nodeId,
  front: r.front,
  classification: r.classification,
  fullName: r.fullName,
  aliases: r.aliases ?? [],
  bio: r.bio,
  photoUrl: r.photoUrl,
  threatLevel: r.threatLevel,
  affiliations: r.affiliations as ProfileAffiliation[],
  timeline: r.timeline as ProfileTimelineItem[],
  tags: r.tags ?? [],
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});


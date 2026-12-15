import { desc, eq, inArray } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { notifications } from "@/drizzle/schema";
import { badRequest } from "@/lib/auth/api";
import { json, readJson, secured } from "@/lib/api";
import { withRls } from "@/lib/db";
import type { NotificationDto } from "@/lib/domain";
import { isUiPreview, previewNotifications } from "@/lib/preview";

export function GET() {
  return secured({}, async (user) => {
    if (isUiPreview()) return json(previewNotifications());
    // RLS (notifications_select_own) membatasi ke milik sendiri; filter eksplisit sebagai lapis kedua.
    const rows = await withRls(user.id, (tx) =>
      tx.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(30),
    );
    return json(rows.map((n): NotificationDto => ({ id: n.id, title: n.title, body: n.body, link: n.link, readAt: n.readAt?.toISOString() ?? null, createdAt: n.createdAt.toISOString() })));
  });
}

const markBody = z.object({ ids: z.array(z.uuid()).min(1).max(100) });

export function POST(request: NextRequest) {
  return secured({ write: true }, async (user) => {
    const parsed = markBody.safeParse(await readJson(request));
    if (!parsed.success) return badRequest("Input tidak valid.");
    await withRls(user.id, (tx) => tx.update(notifications).set({ readAt: new Date() }).where(inArray(notifications.id, parsed.data.ids)));
    return json({ ok: true });
  });
}

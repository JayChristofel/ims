import "server-only";
import { headers } from "next/headers";
import { isUiPreview } from "@/lib/preview";
import { createAdminClient } from "@/lib/supabase/admin";

export type AuditAction = "CREATE" | "READ" | "UPDATE" | "DELETE" | "EXPORT" | "LOGIN" | "LOGOUT";

/**
 * Catat event audit di luar trigger DB (LOGIN/LOGOUT/READ/EXPORT). Trigger hanya mencakup CRUD tabel data.
 * Gagal mencatat tidak boleh memblokir operasi utama, tetapi dilaporkan ke log server.
 */
export async function logAudit(e: {
  userId: string;
  action: AuditAction;
  resourceType: string;
  resourceId?: string | null;
  meta?: Record<string, unknown>;
}): Promise<void> {
  if (isUiPreview()) return;
  try {
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    const { error } = await createAdminClient().from("audit_logs").insert({
      user_id: e.userId,
      action: e.action,
      resource_type: e.resourceType,
      resource_id: e.resourceId ?? null,
      new_value: e.meta ?? null,
      ip_address: ip,
      user_agent: h.get("user-agent"),
    });
    if (error) console.error("[audit] insert gagal", error.message);
  } catch (err) {
    console.error("[audit] gagal mencatat event", err);
  }
}

export const logAuthEvent = (userId: string, action: "LOGIN" | "LOGOUT") =>
  logAudit({ userId, action, resourceType: "auth" });

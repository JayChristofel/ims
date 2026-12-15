import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

/** Catat event autentikasi (trigger DB hanya mencakup CRUD tabel data). Gagal mencatat tidak boleh memblokir login. */
export async function logAuthEvent(userId: string, action: "LOGIN" | "LOGOUT"): Promise<void> {
  try {
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    await createAdminClient()
      .from("audit_logs")
      .insert({
        user_id: userId,
        action,
        resource_type: "auth",
        ip_address: ip,
        user_agent: h.get("user-agent"),
      });
  } catch (err) {
    console.error("[audit] gagal mencatat event auth", err);
  }
}

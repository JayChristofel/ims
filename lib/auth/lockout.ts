import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MINUTES = 15;

interface AttemptRow {
  failed_count: number;
  locked_until: string | null;
}

const norm = (email: string) => email.trim().toLowerCase();

/** Menit tersisa jika akun terkunci; 0 jika tidak. */
export async function lockoutRemainingMinutes(email: string): Promise<number> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("login_attempts")
    .select("failed_count, locked_until")
    .eq("email", norm(email))
    .maybeSingle()
    .overrideTypes<AttemptRow, { merge: false }>();

  if (!data?.locked_until) return 0;
  const ms = new Date(data.locked_until).getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / 60_000) : 0;
}

export async function recordFailedAttempt(email: string): Promise<void> {
  const admin = createAdminClient();
  const key = norm(email);
  const { data } = await admin
    .from("login_attempts")
    .select("failed_count, locked_until")
    .eq("email", key)
    .maybeSingle()
    .overrideTypes<AttemptRow, { merge: false }>();

  // Kunci yang sudah kedaluwarsa memulai hitungan baru.
  const expired = data?.locked_until && new Date(data.locked_until).getTime() <= Date.now();
  const next = (expired ? 0 : (data?.failed_count ?? 0)) + 1;
  const lock = next >= MAX_FAILED_ATTEMPTS;

  await admin.from("login_attempts").upsert({
    email: key,
    failed_count: lock ? 0 : next,
    locked_until: lock ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000).toISOString() : null,
    updated_at: new Date().toISOString(),
  });
}

export async function clearFailedAttempts(email: string): Promise<void> {
  const admin = createAdminClient();
  await admin.from("login_attempts").delete().eq("email", norm(email));
}

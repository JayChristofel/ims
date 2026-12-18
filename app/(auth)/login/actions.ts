"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isUiPreview } from "@/lib/preview";
import { logAuthEvent } from "@/lib/auth/audit";
import { mfaRequired } from "@/lib/auth/mfa";
import {
  clearFailedAttempts,
  lockoutRemainingMinutes,
  recordFailedAttempt,
} from "@/lib/auth/lockout";

export type LoginState =
  | { step: "credentials"; error?: string }
  | { step: "mfa"; factorId: string; error?: string }
  | { step: "enroll"; factorId: string; qrCode: string; secret: string; error?: string };

const GENERIC_ERROR = "Email atau kata sandi tidak valid.";

const credentialsSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(256),
});

const codeSchema = z.object({
  factorId: z.uuid(),
  code: z.string().regex(/^\d{6}$/, "Token harus 6 digit angka."),
});

/** Menentukan langkah berikutnya berdasarkan sesi saat ini (dipakai juga saat halaman dimuat ulang di aal1). */
async function resolveStep(): Promise<LoginState> {
  const supabase = await createClient();

  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verified = factors?.totp.find((f) => f.status === "verified");
  if (verified) return { step: "mfa", factorId: verified.id };

  // Buang faktor yang pernah di-enroll tapi tidak diverifikasi agar tidak menumpuk.
  for (const f of factors?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    issuer: "LENSA",
    friendlyName: `lensa-${Date.now()}`,
  });
  if (error || !data) {
    return { step: "credentials", error: "Gagal menyiapkan MFA. Hubungi administrator." };
  }
  return { step: "enroll", factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

export async function getAuthStep(): Promise<LoginState> {
  if (isUiPreview()) return { step: "credentials" };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { step: "credentials" };
  if (!mfaRequired()) redirect("/");

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === "aal2") redirect("/");
  return resolveStep();
}

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (isUiPreview()) redirect("/");
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { step: "credentials", error: GENERIC_ERROR };
  const { email, password } = parsed.data;

  const remaining = await lockoutRemainingMinutes(email);
  if (remaining > 0) {
    return {
      step: "credentials",
      error: `Akun terkunci karena terlalu banyak percobaan gagal. Coba lagi dalam ${remaining} menit.`,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    await recordFailedAttempt(email);
    return { step: "credentials", error: GENERIC_ERROR };
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("is_active, approved_at")
    .eq("id", data.user.id)
    .single();
  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return {
      step: "credentials",
      error: profile && !profile.approved_at ? "Akun Anda masih menunggu persetujuan administrator." : "Akun tidak aktif. Hubungi administrator.",
    };
  }

  await clearFailedAttempts(email);
  if (!mfaRequired()) {
    await logAuthEvent(data.user.id, "LOGIN");
    redirect("/");
  }
  return resolveStep();
}

export interface MfaResult {
  error?: string;
}

export async function verifyMfa(_prev: MfaResult, formData: FormData): Promise<MfaResult> {
  const parsed = codeSchema.safeParse({
    factorId: formData.get("factorId"),
    code: formData.get("code"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: parsed.data.factorId,
    code: parsed.data.code,
  });
  if (error) return { error: "Token tidak valid atau kedaluwarsa." };

  const { data: auth } = await supabase.auth.getUser();
  if (auth.user) await logAuthEvent(auth.user.id, "LOGIN");

  redirect("/");
}

export async function signOut(): Promise<void> {
  if (isUiPreview()) redirect("/login");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (auth.user) await logAuthEvent(auth.user.id, "LOGOUT");
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

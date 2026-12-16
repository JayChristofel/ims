"use server";

/**
 * Pendaftaran akun. Sengaja TIDAK memakai Supabase: penyedia autentikasi pengganti belum ditentukan.
 * Saat sudah ada, pembuatan akun dipasang di bagian akhir signUp().
 */
import { z } from "zod";
import { passwordPolicy } from "@/lib/auth/password-policy";
import { TEAM_CLUSTERS } from "@/lib/domain";
import { isUiPreview } from "@/lib/preview";

export interface SignUpState {
  done?: boolean;
  error?: string;
  /** Isian dikembalikan agar tidak hilang saat validasi gagal (kata sandi tidak pernah dikembalikan). */
  values?: { fullName: string; email: string; team: string };
}

const schema = z
  .object({
    fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120),
    email: z.email("Email tidak valid.").max(254),
    team: z.enum(TEAM_CLUSTERS, "Pilih tim."),
    password: passwordPolicy.max(256),
    confirm: z.string().max(256),
  })
  .refine((v) => v.password === v.confirm, { message: "Konfirmasi kata sandi tidak sama.", path: ["confirm"] });

export async function signUp(_prev: SignUpState, formData: FormData): Promise<SignUpState> {
  const text = (k: string) => String(formData.get(k) ?? "");
  const values = { fullName: text("fullName"), email: text("email"), team: text("team") };
  const parsed = schema.safeParse({ ...values, password: text("password"), confirm: text("confirm") });
  if (!parsed.success) return { values, error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  if (!isUiPreview()) return { values, error: "Pendaftaran belum tersedia: sistem autentikasi belum dipasang." };
  return { done: true };
}

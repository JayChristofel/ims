"use server";

/**
 * Pendaftaran akun dengan persetujuan admin.
 * Akun dibuat di Supabase Auth lewat service role (pendaftaran publik Supabase dimatikan), selalu NONAKTIF
 * (bawaan kolom user_profiles.is_active) sampai pengelola akses menyetujuinya di Manajemen User.
 */
import { headers } from "next/headers";
import { z } from "zod";
import { passwordPolicy } from "@/lib/auth/password-policy";
import { TEAM_CLUSTERS, TEAM_CLUSTER_META } from "@/lib/domain";
import { isUiPreview } from "@/lib/preview";
import { rateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

export interface SignUpState {
  /** "preview" = mode UI, tidak ada akun yang dibuat. */
  done?: "pending" | "preview";
  error?: string;
  /** Isian dikembalikan agar tidak hilang saat validasi gagal (kata sandi tidak pernah dikembalikan). */
  values?: { fullName: string; email: string; team: string };
}

const SIGNUP_LIMIT = 5; // pendaftaran valid per jam per IP
const HOUR_MS = 3_600_000;

const schema = z
  .object({
    fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120),
    email: z.email("Email tidak valid.").max(254).toLowerCase(),
    team: z.enum(TEAM_CLUSTERS, "Pilih tim."),
    password: passwordPolicy.max(256),
    confirm: z.string().max(256),
  })
  .refine((v) => v.password === v.confirm, { message: "Konfirmasi kata sandi tidak sama.", path: ["confirm"] });

type Admin = ReturnType<typeof createAdminClient>;

/** Beri tahu pengguna yang berhak menyetujui (izin Ubah Manajemen User). Kegagalan hanya dicatat: pendaftar tetap muncul di Manajemen User. */
async function notifyAdmins(admin: Admin, fullName: string, team: string): Promise<void> {
  const { data: roles, error: e0 } = await admin.from("app_role_permissions").select("role_id").eq("permission_id", "users.edit");
  if (e0) return console.error("[signup] gagal memuat peran admin", e0.message);
  if (!roles.length) return;
  const { data, error } = await admin.from("user_profiles").select("id").in("role", roles.map((r) => r.role_id)).eq("is_active", true);
  if (error) return console.error("[signup] gagal memuat admin", error.message);
  if (!data.length) return;
  const { error: e2 } = await admin.from("notifications").insert(
    data.map((u) => ({ user_id: u.id, title: "Pendaftar baru menunggu persetujuan", body: `${fullName} · ${team}`, link: "/dashboard/admin/users" })),
  );
  if (e2) console.error("[signup] notifikasi gagal", e2.message);
}

export async function signUp(_prev: SignUpState, formData: FormData): Promise<SignUpState> {
  const text = (k: string) => String(formData.get(k) ?? "");
  const values = { fullName: text("fullName"), email: text("email"), team: text("team") };
  const parsed = schema.safeParse({ ...values, password: text("password"), confirm: text("confirm") });
  if (!parsed.success) return { values, error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  if (isUiPreview()) return { done: "preview" };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`signup:${ip}`, SIGNUP_LIMIT, HOUR_MS).ok) return { values, error: "Terlalu banyak pendaftaran dari jaringan ini. Coba lagi nanti." };

  const { fullName, email, team, password } = parsed.data;
  const admin = createAdminClient();
  // Alamat email tidak dikonfirmasi lewat surat; identitas pendaftar diperiksa admin saat menyetujui.
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName, team_cluster: team } });
  // Email yang sudah terdaftar dijawab sama agar daftar akun tidak bisa ditebak dari luar.
  if (error?.code === "email_exists") return { done: "pending" };
  if (error) {
    console.error("[signup] gagal membuat akun", error.code, error.message);
    return { values, error: "Pendaftaran gagal diproses. Coba lagi atau hubungi administrator." };
  }
  await notifyAdmins(admin, fullName, TEAM_CLUSTER_META[team].label);
  return { done: "pending" };
}

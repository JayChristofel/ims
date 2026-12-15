import { z } from "zod";

/** Kebijakan kata sandi (dokumen §3.1). Dipakai saat pembuatan user / reset password (admin, Phase 4). */
export const passwordPolicy = z
  .string()
  .min(12, "Minimal 12 karakter.")
  .regex(/[A-Z]/, "Harus mengandung huruf besar.")
  .regex(/[a-z]/, "Harus mengandung huruf kecil.")
  .regex(/[0-9]/, "Harus mengandung angka.")
  .regex(/[^A-Za-z0-9]/, "Harus mengandung karakter spesial.");

import "server-only";
import { z } from "zod";

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  /** Pooler mode transaksi (port 6543). Koneksi sebagai `postgres` → SELALU lewat withRls(). */
  DATABASE_URL: z.string().startsWith("postgres"),
  /** Hanya untuk account lockout (tabel login_attempts). Jangan pernah diekspos ke client. */
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | undefined;

export function env(): ServerEnv {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const keys = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Konfigurasi environment tidak valid: ${keys}. Lihat .env.example.`);
  }
  cached = parsed.data;
  return cached;
}

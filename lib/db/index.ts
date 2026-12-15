import "server-only";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/drizzle/schema";
import { env } from "@/lib/env";

const g = globalThis as unknown as { __lensaPg?: ReturnType<typeof postgres> };

function client() {
  // prepare:false — wajib untuk pooler mode transaksi Supabase.
  g.__lensaPg ??= postgres(env().DATABASE_URL, { prepare: false, max: 5 });
  return g.__lensaPg;
}

export type Tx = Parameters<Parameters<ReturnType<typeof makeDb>["transaction"]>[0]>[0];
const makeDb = () => drizzle(client(), { schema });

/**
 * Jalankan query SEBAGAI user (RLS berlaku).
 *
 * DATABASE_URL terhubung sebagai role `postgres` yang MELEWATI RLS. Di dalam transaksi ini role diganti ke
 * `authenticated` dan klaim JWT diisi, sehingga auth.uid() dan semua policy bekerja seperti lewat PostgREST.
 * JANGAN menjalankan query data user di luar helper ini.
 */
export async function withRls<T>(userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const claims = JSON.stringify({ sub: userId, role: "authenticated" });
  return makeDb().transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('request.jwt.claims', ${claims}, true),
                 set_config('request.jwt.claim.sub', ${userId}, true),
                 set_config('role', 'authenticated', true)`,
    );
    return fn(tx);
  });
}

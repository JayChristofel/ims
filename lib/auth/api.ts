import "server-only";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isUiPreview, PREVIEW_USER } from "@/lib/preview";
import { mfaRequired } from "@/lib/auth/mfa";

export interface ApiUser {
  id: string;
}

/** Validasi sesi di dalam handler (defense-in-depth selain proxy.ts): user valid + MFA aal2. */
export async function getApiUser(): Promise<ApiUser | null> {
  if (isUiPreview()) return { id: PREVIEW_USER.id };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  if (!mfaRequired()) return { id: data.user.id };
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return aal?.currentLevel === "aal2" ? { id: data.user.id } : null;
}

export const unauthorized = () => NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
export const badRequest = (message: string) => NextResponse.json({ error: message }, { status: 400 });
export const notFoundJson = () => NextResponse.json({ error: "Data tidak ditemukan atau akses ditolak." }, { status: 404 });
export const noStore = { "Cache-Control": "private, no-store" } as const;

/** Kode SQLSTATE 42501 = ditolak RLS. 23503 = FK tidak ada. */
export function dbErrorResponse(err: unknown): NextResponse {
  // Sinyal internal Next (bail-out prerender, redirect, notFound) harus diteruskan, bukan dicatat sebagai error DB.
  unstable_rethrow(err);
  const e = err as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  const code = e?.code ?? e?.cause?.code;
  // Penolakan anti-eskalasi dari trigger DB: pesannya sudah ramah dan aman ditampilkan.
  if (code === "LN403") return NextResponse.json({ error: (e.cause?.code === "LN403" ? e.cause.message : e.message) ?? "Akses ditolak." }, { status: 403 });
  if (code === "42501") return NextResponse.json({ error: "Akses ditolak oleh kebijakan keamanan (clearance/front/role)." }, { status: 403 });
  if (code === "23503") return NextResponse.json({ error: "Referensi data tidak valid." }, { status: 400 });
  if (code === "23505") return NextResponse.json({ error: "Data tersebut sudah tercatat." }, { status: 409 });
  console.error("[api] db error", err);
  return NextResponse.json({ error: "Terjadi kesalahan server." }, { status: 500 });
}

/** Mode pratinjau tidak punya database: perubahan ditolak dengan pesan jelas (bukan pura-pura tersimpan). */
export function previewWriteBlock(): NextResponse | null {
  return isUiPreview()
    ? NextResponse.json({ error: "Mode pratinjau UI: perubahan tidak disimpan (tidak ada database)." }, { status: 403 })
    : null;
}

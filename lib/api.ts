import "server-only";
import { NextResponse } from "next/server";
import { dbErrorResponse, getApiUser, previewWriteBlock, unauthorized, type ApiUser } from "@/lib/auth/api";

/**
 * Pembungkus Route Handler: autentikasi (+MFA), blokir tulis di mode pratinjau, dan penanganan error DB seragam.
 * Handler tidak boleh membocorkan detail error internal ke client.
 */
export async function secured(
  opts: { write?: boolean },
  fn: (user: ApiUser) => Promise<Response>,
): Promise<Response> {
  const user = await getApiUser();
  if (!user) return unauthorized();
  if (opts.write) {
    const blocked = previewWriteBlock();
    if (blocked) return blocked;
  }
  try {
    return await fn(user);
  } catch (err) {
    return dbErrorResponse(err);
  }
}

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function readJson(request: Request): Promise<unknown> {
  return request.json().catch(() => null);
}

/** Escape wildcard LIKE agar input user diperlakukan literal. */
export const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Endpoint fitur revisi 1.2–1.3 di mode backend: tabel belum ada sampai migrasi disetujui & diterapkan. */
export const notMigrated = () =>
  json({ error: "Fitur ini menunggu migrasi database revisi 1.2 (lihat dokumen teknis §4). Saat ini hanya tersedia di mode UI." }, 501);

"use client";

import { mockWrite, UI_MODE } from "@/lib/mock-api";

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  // Mode UI: tidak ada database — penulisan ditolak di browser, tanpa memanggil server.
  if (UI_MODE) return mockWrite(method, url, body) as Promise<T>;
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok) throw new Error(json?.error ?? `Permintaan gagal (${res.status})`);
  return json as T;
}

export const apiPost = <T>(url: string, body: unknown) => request<T>("POST", url, body);
export const apiPatch = <T>(url: string, body: unknown) => request<T>("PATCH", url, body);
export const apiDelete = <T>(url: string) => request<T>("DELETE", url);

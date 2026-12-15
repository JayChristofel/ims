"use client";

import { useQuery } from "@tanstack/react-query";
import type { Front, IntelOverview, Source } from "@/lib/domain";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Permintaan gagal (${res.status})`);
  return (await res.json()) as T;
}

/** Semua pembacaan data melalui Route Handler — client tidak pernah berbicara langsung ke Supabase. */
export function useIntelOverview(front: Front, sources: Source[], q: string) {
  const params = new URLSearchParams({ front, sources: sources.join(",") });
  if (q.trim()) params.set("q", q.trim());
  return useQuery({
    queryKey: ["intel", front, [...sources].sort().join(","), q.trim()],
    queryFn: () => getJson<IntelOverview>(`/api/intel?${params}`),
    placeholderData: (prev) => prev,
    enabled: sources.length > 0,
  });
}

export function useFrontCounts() {
  return useQuery({
    queryKey: ["intel-counts"],
    queryFn: () => getJson<Record<Front, number>>("/api/intel/counts"),
    refetchInterval: 60_000,
  });
}

import type { NetworkGraphDto, WaypointDto } from "@/lib/domain";

export function useNetwork(front: Front) {
  return useQuery({
    queryKey: ["network", front],
    queryFn: () => getJson<NetworkGraphDto>(`/api/network?front=${front}`),
  });
}

export function useWaypoints(front: Front) {
  return useQuery({
    queryKey: ["waypoints", front],
    queryFn: () => getJson<WaypointDto[]>(`/api/movement/waypoints?front=${front}`),
  });
}

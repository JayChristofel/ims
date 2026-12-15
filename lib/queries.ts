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
    refetchInterval: 30_000,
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
    refetchInterval: 30_000,
    queryFn: () => getJson<NetworkGraphDto>(`/api/network?front=${front}`),
  });
}

export function useWaypoints(front: Front) {
  return useQuery({
    queryKey: ["waypoints", front],
    refetchInterval: 30_000,
    queryFn: () => getJson<WaypointDto[]>(`/api/movement/waypoints?front=${front}`),
  });
}

import type { ProfileDetailDto, ProfileDto, ReportDetailDto, ReportDto, ThreatLevel } from "@/lib/domain";

export function useProfiles(front: Front, q: string, threat: ThreatLevel | "") {
  const p = new URLSearchParams({ front });
  if (q.trim()) p.set("q", q.trim());
  if (threat) p.set("threat", threat);
  return useQuery({
    queryKey: ["profiles", front, q.trim(), threat],
    refetchInterval: 30_000,
    queryFn: () => getJson<ProfileDto[]>(`/api/profiling?${p}`),
    placeholderData: (prev) => prev,
  });
}

export function useProfile(id: string | null) {
  return useQuery({
    queryKey: ["profile", id],
    queryFn: () => getJson<ProfileDetailDto>(`/api/profiling/${id}`),
    enabled: !!id,
  });
}

export function useReports(front: Front) {
  return useQuery({ queryKey: ["reports", front],
    refetchInterval: 30_000, queryFn: () => getJson<ReportDto[]>(`/api/reports?front=${front}`) });
}

export function useReport(id: string | null) {
  return useQuery({
    queryKey: ["report", id],
    queryFn: () => getJson<ReportDetailDto>(`/api/reports/${id}`),
    enabled: !!id,
  });
}

import { useInfiniteQuery } from "@tanstack/react-query";
import type { AdminUserDto, AttachmentDto, AuditActionName, AuditPageDto, NotificationDto } from "@/lib/domain";

export function useAudit(filters: { action: AuditActionName | ""; q: string }) {
  return useInfiniteQuery({
    queryKey: ["audit", filters.action, filters.q.trim()],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams();
      if (filters.action) p.set("action", filters.action);
      if (filters.q.trim()) p.set("q", filters.q.trim());
      if (pageParam) p.set("before", pageParam);
      return getJson<AuditPageDto>(`/api/admin/audit?${p}`);
    },
    getNextPageParam: (last) => last.nextBefore,
  });
}

export const useAdminUsers = () => useQuery({ queryKey: ["admin-users"], queryFn: () => getJson<AdminUserDto[]>("/api/admin/users") });

export function useNotifications() {
  return useQuery({ queryKey: ["notifications"], queryFn: () => getJson<NotificationDto[]>("/api/notifications"), refetchInterval: 30_000 });
}

export function useAttachments(resourceType: string, resourceId: string) {
  return useQuery({
    queryKey: ["attachments", resourceType, resourceId],
    queryFn: () => getJson<AttachmentDto[]>(`/api/attachments?resourceType=${resourceType}&resourceId=${resourceId}`),
  });
}

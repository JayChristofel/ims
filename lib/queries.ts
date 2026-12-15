"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { Front, IntelOverview, Source } from "@/lib/domain";
import type { BangsitDto, BangsitSnapshotDto, KpiDto, LapharItemDto, SecurityIncidentDto, TeamCluster } from "@/lib/domain";
import type { NetworkGraphDto, WaypointDto } from "@/lib/domain";
import type { ProfileDetailDto, ProfileDto, ReportDetailDto, ReportDto, ThreatLevel } from "@/lib/domain";
import type { AdminUserDto, AttachmentDto, AuditActionName, AuditPageDto, NotificationDto } from "@/lib/domain";
import { mockGet, UI_MODE } from "@/lib/mock-api";

async function getJson<T>(url: string): Promise<T> {
  // Mode UI: data fiktif dibaca langsung di browser — tidak bergantung pada server API.
  if (UI_MODE) return mockGet<T>(url);
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Permintaan gagal (${res.status})`);
  return (await res.json()) as T;
}

/** Backend nyata: semua pembacaan melalui Route Handler — client tidak pernah berbicara langsung ke Supabase. */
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

/* ───────── Revisi 1.2–1.3 ───────── */

export function useLaphar(front: Front) {
  return useQuery({ queryKey: ["laphar", front], refetchInterval: 60_000, queryFn: () => getJson<LapharItemDto[]>(`/api/laphar?front=${front}`) });
}

export function useIncidents(front: Front) {
  return useQuery({ queryKey: ["incidents", front], refetchInterval: 60_000, queryFn: () => getJson<SecurityIncidentDto[]>(`/api/incidents?front=${front}`) });
}

export interface PeriodScope { days?: number; from?: string; to?: string; fronts?: Front[]; clusters?: TeamCluster[] }

function scopeParams(s: PeriodScope) {
  const p = new URLSearchParams();
  if (s.from && s.to) { p.set("from", s.from); p.set("to", s.to); } else if (s.days) p.set("days", String(s.days));
  if (s.fronts?.length) p.set("fronts", s.fronts.join(","));
  if (s.clusters?.length) p.set("clusters", s.clusters.join(","));
  return p;
}

export function useKpi(scope: PeriodScope) {
  const p = scopeParams(scope);
  return useQuery({ queryKey: ["kpi", p.toString()], queryFn: () => getJson<KpiDto>(`/api/kpi?${p}`), placeholderData: (prev) => prev });
}

export function useBangsitSnapshot(scope: PeriodScope) {
  const p = scopeParams(scope);
  return useQuery({ queryKey: ["bangsit-snapshot", p.toString()], queryFn: () => getJson<BangsitSnapshotDto>(`/api/bangsit/snapshot?${p}`), placeholderData: (prev) => prev });
}

export const useBangsitList = () => useQuery({ queryKey: ["bangsit"], queryFn: () => getJson<BangsitDto[]>("/api/bangsit") });

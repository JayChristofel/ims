/**
 * Sasaran prioritas: orang & organisasi yang bisa dipilih untuk menyaring semua menu dan dibandingkan.
 * Fungsi murni — dipakai hook data, snapshot Bangsit, dan halaman Perbandingan.
 */
import { z } from "zod";
import { FRONTS } from "@/lib/domain";
import type { Front, LapharItemDto, NetworkGraphDto, ProfileDto, SecurityIncidentDto, WaypointDto } from "@/lib/domain";

export const TARGET_TYPES = ["person", "organization"] as const;
export type TargetType = (typeof TARGET_TYPES)[number];
export const TARGET_TYPE_LABEL: Record<TargetType, string> = { person: "Perorangan", organization: "Organisasi" };

export interface Target {
  key: string;
  label: string;
  type: TargetType;
  /** null = pelaku yang tercatat di gangguan keamanan tetapi belum ada di peta jaringan. */
  nodeId: string | null;
  /** Nama yang dicocokkan pada teks (organisasi ikut membawa nama anggotanya). */
  names: string[];
  /** Node milik sasaran (organisasi: dirinya + anggota yang terhubung). */
  ids: string[];
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
/** Nama tanpa keterangan dalam kurung: "Kapten Arif (alias Elang)" → "kapten arif". */
const nameKey = (s: string) => norm(s.replace(/\([^)]*\)/g, " "));

export function buildTargets(network: NetworkGraphDto, incidents: SecurityIncidentDto[] = []): Target[] {
  const byId = new Map(network.nodes.map((n) => [n.id, n]));
  const out: Target[] = [];
  for (const n of network.nodes) {
    if (n.nodeType !== "person" && n.nodeType !== "organization") continue;
    const members = n.nodeType !== "organization" ? [] : network.edges
      .flatMap((e) => (e.sourceNode === n.id ? [e.targetNode] : e.targetNode === n.id ? [e.sourceNode] : []))
      .map((id) => byId.get(id))
      .filter((m) => m?.nodeType === "person");
    out.push({
      key: n.id, label: n.label, type: n.nodeType, nodeId: n.id,
      names: [n.label, ...members.map((m) => m!.label)],
      ids: [n.id, ...members.map((m) => m!.id)],
    });
  }
  const known = new Set(out.map((t) => nameKey(t.label)));
  for (const i of incidents) {
    const k = nameKey(i.perpetrator);
    if (!k || known.has(k)) continue;
    known.add(k);
    out.push({ key: `name:${k}`, label: i.perpetrator.trim(), type: "organization", nodeId: null, names: [i.perpetrator.trim()], ids: [] });
  }
  return out;
}

export interface Scope { names: string[]; ids: string[] }

export const toScope = (targets: Target[]): Scope => ({ names: targets.flatMap((t) => t.names), ids: targets.flatMap((t) => t.ids) });

export function mentions(scope: Scope, text: string | null | undefined): boolean {
  if (!text) return false;
  const hay = norm(text);
  return scope.names.some((n) => hay.includes(nameKey(n)));
}

export const filterLaphar = (list: LapharItemDto[], s: Scope) => list.filter((i) => mentions(s, i.keyFigure) || mentions(s, i.summary));
export const filterIncidents = (list: SecurityIncidentDto[], s: Scope) => list.filter((i) => mentions(s, i.perpetrator));
export const filterWaypoints = (list: WaypointDto[], s: Scope) => list.filter((w) => w.entityId !== null && s.ids.includes(w.entityId));
export const filterProfiles = (list: ProfileDto[], s: Scope) => list.filter((p) => (p.nodeId !== null && s.ids.includes(p.nodeId)) || s.names.some((n) => nameKey(n) === nameKey(p.fullName)));

/** Sasaran beserta tetangga langsungnya, agar relasinya tetap terbaca. */
export function filterNetwork(g: NetworkGraphDto, s: Scope): NetworkGraphDto {
  const own = new Set(s.ids);
  const edges = g.edges.filter((e) => own.has(e.sourceNode) || own.has(e.targetNode));
  const keep = new Set([...own, ...edges.flatMap((e) => [e.sourceNode, e.targetNode])]);
  return { nodes: g.nodes.filter((n) => keep.has(n.id)), edges };
}

const scopesSchema = z.partialRecord(z.enum(FRONTS), z.object({ names: z.array(z.string()), ids: z.array(z.string()) }));

/** Cakupan sasaran per front dari parameter `targets` (JSON); isi yang tidak valid diabaikan. */
export function targetScopes(params: Record<string, string>): Partial<Record<Front, Scope>> {
  try {
    return scopesSchema.safeParse(JSON.parse(params.targets ?? "{}")).data ?? {};
  } catch {
    return {};
  }
}

export const narrow = <T,>(list: T, scope: Scope | undefined, filter: (list: T, scope: Scope) => T) => (scope ? filter(list, scope) : list);

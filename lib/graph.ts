import type { NetworkEdgeDto, NetworkGraphDto, NetworkNodeDto, Source } from "@/lib/domain";

export const NODE_STYLE: Record<NetworkNodeDto["nodeType"], { color: string; shape: string; label: string }> = {
  person: { color: "#38bdf8", shape: "dot", label: "Person" },
  organization: { color: "#34d399", shape: "square", label: "Organization" },
  location: { color: "#fbbf24", shape: "triangle", label: "Location" },
  event: { color: "#c084fc", shape: "diamond", label: "Event" },
  asset: { color: "#cbd5e1", shape: "hexagon", label: "Asset" },
};

/** Warna & efek energi per tipe relasi di power map 3D (dibedakan juga oleh jumlah/kecepatan partikel dan tebal garis). */
export const EDGE_FX: Record<NetworkEdgeDto["edgeType"], { color: string; particles: number; speed: number; width: number; curve: number }> = {
  affiliation: { color: "#60a5fa", particles: 1, speed: 0.004, width: 0.6, curve: 0 },
  communication: { color: "#c084fc", particles: 3, speed: 0.012, width: 0.5, curve: 0.18 },
  financial: { color: "#facc15", particles: 4, speed: 0.007, width: 0.8, curve: 0.08 },
  kinship: { color: "#f472b6", particles: 0, speed: 0, width: 1.6, curve: 0 },
  command: { color: "#f87171", particles: 2, speed: 0.009, width: 1.1, curve: 0 },
};

/** Bobot pengaruh per tipe relasi — dasar skor "kekuatan" pada power map. */
export const EDGE_POWER: Record<NetworkEdgeDto["edgeType"], number> = { command: 1.6, financial: 1.4, kinship: 1.2, affiliation: 1, communication: 0.8 };

/** Skor pengaruh = derajat berbobot (tipe relasi × weight), dinormalisasi 0–1. */
export function powerScores(nodeIds: string[], edges: NetworkEdgeDto[]): Map<string, number> {
  const raw = new Map(nodeIds.map((id) => [id, 0]));
  for (const e of edges) {
    const w = EDGE_POWER[e.edgeType] * (e.weight || 1);
    // Pengirim komando/finansial mendapat porsi lebih besar dari penerima.
    const outBias = e.edgeType === "command" || e.edgeType === "financial" ? 1.25 : 1;
    if (raw.has(e.sourceNode)) raw.set(e.sourceNode, (raw.get(e.sourceNode) ?? 0) + w * outBias);
    if (raw.has(e.targetNode)) raw.set(e.targetNode, (raw.get(e.targetNode) ?? 0) + w);
  }
  const max = Math.max(1e-9, ...raw.values());
  return new Map([...raw].map(([k, v]) => [k, v / max]));
}

/** Gaya garis berbeda per tipe relasi (tidak hanya warna). */
export const EDGE_STYLE: Record<NetworkEdgeDto["edgeType"], { dashes: boolean | number[]; width: number; label: string }> = {
  affiliation: { dashes: false, width: 1.5, label: "Affiliation" },
  communication: { dashes: [6, 5], width: 1.5, label: "Communication" },
  financial: { dashes: [2, 6], width: 2, label: "Financial" },
  kinship: { dashes: false, width: 3.5, label: "Kinship" },
  command: { dashes: [14, 4, 2, 4], width: 2, label: "Command" },
};

/** Komponen terhubung (union-find). Mengembalikan daftar kumpulan id node, urut terbesar dulu. */
export function connectedComponents(nodeIds: string[], edges: { sourceNode: string; targetNode: string }[]): string[][] {
  const parent = new Map<string, string>(nodeIds.map((id) => [id, id]));
  const find = (x: string): string => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r) as string;
    let c = x;
    while (parent.get(c) !== r) {
      const next = parent.get(c) as string;
      parent.set(c, r);
      c = next;
    }
    return r;
  };
  for (const e of edges) {
    if (parent.has(e.sourceNode) && parent.has(e.targetNode)) parent.set(find(e.sourceNode), find(e.targetNode));
  }
  const groups = new Map<string, string[]>();
  for (const id of nodeIds) {
    const r = find(id);
    const g = groups.get(r);
    if (g) g.push(id);
    else groups.set(r, [id]);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length);
}

const xml = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c] as string);

/** Serialisasi graf ke SVG mandiri dari posisi node (proyeksi XY dari layout 3D). */
export function graphToSvg(nodes: NetworkNodeDto[], edges: NetworkEdgeDto[], pos: Record<string, { x: number; y: number }>): string {
  const pts = nodes.map((n) => pos[n.id]).filter(Boolean);
  if (pts.length === 0) return "";
  const pad = 60;
  const minX = Math.min(...pts.map((p) => p.x)) - pad;
  const minY = Math.min(...pts.map((p) => p.y)) - pad;
  const w = Math.max(...pts.map((p) => p.x)) + pad - minX;
  const h = Math.max(...pts.map((p) => p.y)) + pad - minY;

  const lines = edges
    .filter((e) => pos[e.sourceNode] && pos[e.targetNode])
    .map((e) => {
      const a = pos[e.sourceNode];
      const b = pos[e.targetNode];
      const st = EDGE_STYLE[e.edgeType];
      const dash = Array.isArray(st.dashes) ? ` stroke-dasharray="${st.dashes.join(" ")}"` : "";
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${EDGE_FX[e.edgeType].color}" stroke-opacity="0.7" stroke-width="${st.width}"${dash}/>`;
    });
  const dots = nodes
    .filter((n) => pos[n.id])
    .map((n) => {
      const p = pos[n.id];
      return `<circle cx="${p.x}" cy="${p.y}" r="10" fill="${NODE_STYLE[n.nodeType].color}"/><text x="${p.x}" y="${p.y + 26}" fill="#e2e8f0" font-family="sans-serif" font-size="12" text-anchor="middle">${xml(n.label)}</text>`;
    });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${w} ${h}" width="${w}" height="${h}"><rect x="${minX}" y="${minY}" width="${w}" height="${h}" fill="#04060c"/>${lines.join("")}${dots.join("")}</svg>`;
}

export function download(filename: string, href: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.click();
}

/** Node & relasi yang tampil sesuai filter sumber input (sidebar) — dipakai Peta Jaringan & Dashboard. */
export function filterGraphBySources(data: NetworkGraphDto | undefined, sources: readonly Source[]) {
  const nodes = (data?.nodes ?? []).filter((n) => sources.includes(n.source));
  const ids = new Set(nodes.map((n) => n.id));
  const edges = (data?.edges ?? []).filter((e) => sources.includes(e.source) && ids.has(e.sourceNode) && ids.has(e.targetNode));
  return { nodes, edges };
}

/** Analitik power map: skor pengaruh, peringkat, derajat, klaster (komponen ≥ 3 node), densitas. */
export function analyzeGraph(nodes: NetworkNodeDto[], edges: NetworkEdgeDto[]) {
  const power = powerScores(nodes.map((n) => n.id), edges);
  const degree = new Map<string, number>();
  for (const e of edges) {
    degree.set(e.sourceNode, (degree.get(e.sourceNode) ?? 0) + 1);
    degree.set(e.targetNode, (degree.get(e.targetNode) ?? 0) + 1);
  }
  const ranked = [...nodes].sort((a, b) => (power.get(b.id) ?? 0) - (power.get(a.id) ?? 0));
  const rank = new Map(ranked.map((n, i) => [n.id, i]));
  const groups = connectedComponents(nodes.map((n) => n.id), edges).filter((g) => g.length >= 3);
  const cluster = new Map<string, number>();
  groups.forEach((g, i) => g.forEach((id) => cluster.set(id, i)));
  const n = nodes.length;
  const density = n > 1 ? (2 * edges.length) / (n * (n - 1)) : 0;
  return { power, degree, ranked, rank, groups, cluster, density };
}

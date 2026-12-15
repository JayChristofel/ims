import type { NetworkEdgeDto, NetworkNodeDto } from "@/lib/domain";

export const NODE_STYLE: Record<NetworkNodeDto["nodeType"], { color: string; shape: string; label: string }> = {
  person: { color: "#3b82f6", shape: "dot", label: "Person" },
  organization: { color: "#22c55e", shape: "square", label: "Organization" },
  location: { color: "#f59e0b", shape: "triangle", label: "Location" },
  event: { color: "#8b5cf6", shape: "diamond", label: "Event" },
  asset: { color: "#94a3b8", shape: "hexagon", label: "Asset" },
};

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

/** Serialisasi graf ke SVG mandiri dari posisi vis-network. */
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
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#64748b" stroke-width="${st.width}"${dash}/>`;
    });
  const dots = nodes
    .filter((n) => pos[n.id])
    .map((n) => {
      const p = pos[n.id];
      return `<circle cx="${p.x}" cy="${p.y}" r="10" fill="${NODE_STYLE[n.nodeType].color}"/><text x="${p.x}" y="${p.y + 26}" fill="#e2e8f0" font-family="sans-serif" font-size="12" text-anchor="middle">${xml(n.label)}</text>`;
    });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${w} ${h}" width="${w}" height="${h}"><rect x="${minX}" y="${minY}" width="${w}" height="${h}" fill="#0a0e17"/>${lines.join("")}${dots.join("")}</svg>`;
}

export function download(filename: string, href: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.click();
}

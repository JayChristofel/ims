/**
 * Pembangun objek Three.js untuk power map. Modul ini tidak meng-import `three` secara statis:
 * namespace THREE diberikan oleh pemanggil (di-import dinamis, client-only) agar tidak masuk bundle server.
 */
import type * as ThreeNS from "three";
import type SpriteTextCls from "three-spritetext";
import type { NetworkEdgeDto, NetworkNodeDto } from "@/lib/domain";
import { NODE_STYLE } from "@/lib/graph";

export type Three = typeof ThreeNS;

export interface GNode {
  id: string;
  dto: NetworkNodeDto;
  power: number;
  rank: number;
  degree: number;
  cluster: number;
  x?: number;
  y?: number;
  z?: number;
  vx?: number;
  vy?: number;
  vz?: number;
  fx?: number;
  fy?: number;
  fz?: number;
}

export interface GLink {
  id: string;
  source: string | GNode;
  target: string | GNode;
  dto: NetworkEdgeDto;
}

export interface NodeVisual {
  group: ThreeNS.Group;
  core: ThreeNS.Mesh;
  shell: ThreeNS.Mesh;
  halo: ThreeNS.Sprite;
  label: ThreeNS.Sprite | null;
  ring: ThreeNS.Mesh | null;
  size: number;
  baseHalo: number;
}

/** Palet klaster (mode Klaster) — kontras di latar gelap. */
export const CLUSTER_PALETTE = ["#22d3ee", "#f472b6", "#a3e635", "#fb923c", "#a78bfa", "#facc15", "#2dd4bf", "#f87171"];

export const nodeSize = (power: number) => 3.2 + power * 7.5;

let glowCache: ThreeNS.Texture | null = null;
export function glowTexture(T: Three): ThreeNS.Texture {
  if (glowCache) return glowCache;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.18, "rgba(255,255,255,0.55)");
  grd.addColorStop(0.45, "rgba(255,255,255,0.12)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  glowCache = new T.CanvasTexture(c);
  glowCache.colorSpace = T.SRGBColorSpace;
  return glowCache;
}

function geometryFor(T: Three, type: NetworkNodeDto["nodeType"], s: number): ThreeNS.BufferGeometry {
  switch (type) {
    case "organization":
      return new T.BoxGeometry(s * 1.45, s * 1.45, s * 1.45);
    case "location": {
      const g = new T.ConeGeometry(s * 0.95, s * 2.2, 4);
      g.rotateX(Math.PI);
      return g;
    }
    case "event":
      return new T.OctahedronGeometry(s * 1.3);
    case "asset":
      return new T.IcosahedronGeometry(s * 1.15, 0);
    default:
      return new T.SphereGeometry(s, 28, 18);
  }
}

export function buildNodeVisual(
  T: Three,
  SpriteText: typeof SpriteTextCls,
  n: GNode,
  opts: { clusterMode: boolean; showLabel: boolean; showHalo: boolean },
): NodeVisual {
  const size = nodeSize(n.power);
  const color = opts.clusterMode && n.cluster >= 0 ? CLUSTER_PALETTE[n.cluster % CLUSTER_PALETTE.length] : NODE_STYLE[n.dto.nodeType].color;
  const group = new T.Group();

  const geo = geometryFor(T, n.dto.nodeType, size);
  const core = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.22 + n.power * 0.22, metalness: 0.35, roughness: 0.3, transparent: true }),
  );
  if (n.dto.nodeType === "organization") core.rotation.set(0.6, 0.8, 0);
  group.add(core);

  // Cangkang wireframe: kesan "hologram" taktis.
  const shell = new T.Mesh(geo, new T.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.22, depthWrite: false }));
  shell.scale.setScalar(1.45);
  shell.rotation.copy(core.rotation);
  group.add(shell);

  const baseHalo = size * (2.6 + n.power * 1.6);
  const halo = new T.Sprite(
    new T.SpriteMaterial({ map: glowTexture(T), color, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: opts.showHalo ? 0.16 + n.power * 0.14 : 0 }),
  );
  halo.scale.setScalar(baseHalo);
  group.add(halo);

  // Cincin orbit untuk 3 aktor paling berpengaruh.
  let ring: ThreeNS.Mesh | null = null;
  if (n.rank < 3 && n.power > 0) {
    ring = new T.Mesh(new T.TorusGeometry(size * 2.3, 0.35, 8, 72), new T.MeshBasicMaterial({ color: "#67e8f9", transparent: true, opacity: 0.45 }));
    ring.rotation.x = Math.PI / 2.4;
    group.add(ring);
  }

  let label: ThreeNS.Sprite | null = null;
  if (opts.showLabel) {
    const t = new SpriteText(n.dto.label, n.rank < 3 ? 4.2 : 3.2, n.rank < 3 ? "#ecfeff" : "#cbd5e1");
    t.fontFace = "Inter, ui-sans-serif, sans-serif";
    t.fontWeight = n.rank < 3 ? "700" : "500";
    t.backgroundColor = "rgba(4,7,14,0.88)";
    t.padding = [2.2, 1.1];
    t.borderRadius = 2;
    t.borderWidth = 0.25;
    t.borderColor = n.rank < 3 ? "rgba(103,232,249,0.7)" : "rgba(148,163,184,0.25)";
    t.position.y = -(size * 2.2 + 4.5);
    // Label selalu digambar di atas halo/relasi agar tetap terbaca.
    const lm = t.material as ThreeNS.SpriteMaterial;
    lm.depthWrite = false;
    lm.depthTest = false;
    t.renderOrder = 10;
    label = t;
    group.add(t);
  }

  return { group, core, shell, halo, label, ring, size, baseHalo };
}

/** Redupkan/terangkan satu node tanpa membangun ulang objek. */
export function setVisualAlpha(v: NodeVisual, alpha: number, emphasized: boolean) {
  (v.core.material as ThreeNS.MeshStandardMaterial).opacity = alpha;
  (v.shell.material as ThreeNS.MeshBasicMaterial).opacity = 0.22 * alpha;
  const hm = v.halo.material as ThreeNS.SpriteMaterial;
  hm.opacity = Math.min(1, (emphasized ? 0.38 : 0.22) * alpha);
  v.halo.scale.setScalar(v.baseHalo * (emphasized ? 1.25 : 1));
  if (v.label) (v.label.material as ThreeNS.SpriteMaterial).opacity = alpha < 0.5 ? 0.15 : 1;
  if (v.ring) (v.ring.material as ThreeNS.MeshBasicMaterial).opacity = 0.45 * alpha;
}

/** Latar: bintang + grid polar (bidang XY, di belakang graf). */
export function buildBackdrop(T: Three): ThreeNS.Group {
  const g = new T.Group();
  const N = 1800;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = 900 + Math.random() * 900;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    pos[i * 3 + 2] = r * Math.cos(ph);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.add(new T.Points(geo, new T.PointsMaterial({ color: "#7dd3fc", size: 1.6, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false })));

  const grid = new T.PolarGridHelper(520, 16, 9, 96, "#155e75", "#0f2a3a");
  grid.rotation.x = Math.PI / 2;
  grid.position.z = -280;
  for (const m of Array.isArray(grid.material) ? grid.material : [grid.material]) {
    m.transparent = true;
    m.opacity = 0.35;
    m.depthWrite = false;
  }
  g.add(grid);
  return g;
}

/** Kubah klaster transparan; posisi & skala diperbarui tiap frame. */
export function buildHull(T: Three, color: string): ThreeNS.Group {
  const g = new T.Group();
  const geo = new T.IcosahedronGeometry(1, 2);
  g.add(new T.Mesh(geo, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.045, depthWrite: false })));
  g.add(new T.Mesh(geo, new T.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.12, depthWrite: false })));
  return g;
}

export function disposeObject(o: ThreeNS.Object3D) {
  o.traverse((c) => {
    const m = c as ThreeNS.Mesh;
    m.geometry?.dispose?.();
    const mat = m.material as ThreeNS.Material | ThreeNS.Material[] | undefined;
    for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) {
      // Tekstur label (SpriteText) milik objek; tekstur glow dibagi bersama → jangan dibuang.
      const map = (x as ThreeNS.SpriteMaterial).map;
      if (map && map !== glowCache) map.dispose();
      x.dispose();
    }
  });
}

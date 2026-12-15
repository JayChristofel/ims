"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ForceGraph3DInstance } from "3d-force-graph";
import type * as ThreeNS from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DetailSidebar } from "@/components/layout/detail-sidebar";
import { EdgeForm } from "@/components/forms/edge-form";
import { btnDanger, btnPrimary, btnSecondary, btnTool } from "@/components/forms/fields";
import { NODE_TYPE_LABEL, NodeForm } from "@/components/forms/node-form";
import { ClassificationBadge, SourceBadge } from "@/components/shared/badges";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { apiDelete } from "@/lib/client-api";
import type { Classification, Front, NetworkNodeDto } from "@/lib/domain";
import { FRONT_META } from "@/lib/domain";
import { connectedComponents, download, EDGE_FX, EDGE_STYLE, graphToSvg, NODE_STYLE, powerScores } from "@/lib/graph";
import { useNetwork } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import {
  buildBackdrop,
  buildHull,
  buildNodeVisual,
  CLUSTER_PALETTE,
  disposeObject,
  setVisualAlpha,
  type GLink,
  type GNode,
  type NodeVisual,
  type Three,
} from "./network/scene";

type ModalState = { kind: "node" } | { kind: "node-edit"; node: NetworkNodeDto } | { kind: "edge"; from?: string; to?: string } | null;
type Graph = ForceGraph3DInstance<GNode, GLink>;

/** Ambang performa: graf besar mematikan label/halo/partikel sekunder. */
const BIG_NODES = 400;
const BIG_EDGES = 1500;

type MenuAction = "detail" | "focus" | "edit" | "edge" | "delete";
const MENU_ITEMS: { a: MenuAction; t: string; icon: string; write: boolean; danger?: boolean }[] = [
  { a: "detail", t: "Lihat Detail", icon: "badge", write: false },
  { a: "focus", t: "Fokus Kamera", icon: "center_focus_strong", write: false },
  { a: "edit", t: "Edit", icon: "edit", write: true },
  { a: "edge", t: "Tambah Koneksi", icon: "share", write: true },
  { a: "delete", t: "Hapus", icon: "delete", write: true, danger: true },
];

const endId = (e: string | GNode) => (typeof e === "string" ? e : e.id);

/** Glyph bentuk node untuk legenda (selaras dengan geometri 3D). */
function ShapeGlyph({ type, color }: { type: NetworkNodeDto["nodeType"]; color: string }) {
  const common = { fill: color, stroke: color, strokeOpacity: 0.5, strokeWidth: 1 };
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
      {type === "person" && <circle cx="8" cy="8" r="5.5" {...common} />}
      {type === "organization" && <rect x="3" y="3" width="10" height="10" rx="1.5" {...common} />}
      {type === "location" && <path d="M8 14 L3 4 L13 4 Z" {...common} />}
      {type === "event" && <path d="M8 2 L14 8 L8 14 L2 8 Z" {...common} />}
      {type === "asset" && <path d="M8 2 L13.2 5 V11 L8 14 L2.8 11 V5 Z" {...common} />}
    </svg>
  );
}

export function NetworkGraph({ front, clearance, canWrite }: { front: Front; clearance: Classification; canWrite: boolean }) {
  const qc = useQueryClient();
  const { data, isPending, isError, refetch } = useNetwork(front);
  const sources = useUiStore((s) => s.sources);
  const search = useUiStore((s) => s.search);
  const openDetail = useUiStore((s) => s.openDetail);
  const closeDetail = useUiStore((s) => s.closeDetail);

  const wrapRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Graph | null>(null);
  const threeRef = useRef<{ T: Three; SpriteText: typeof import("three-spritetext").default; bloom: UnrealBloomPass } | null>(null);
  const visualsRef = useRef(new Map<string, NodeVisual>());
  const gNodesRef = useRef(new Map<string, GNode>());
  const adjRef = useRef(new Map<string, Set<string>>());
  const hullsRef = useRef<{ obj: ThreeNS.Group; members: string[] }[]>([]);
  const sigRef = useRef("");
  const hoverRef = useRef<string | null>(null);
  const selectedRef = useRef<string | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  const [ready, setReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; id: string } | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; w: number; id: string } | null>(null);
  const [clustered, setClustered] = useState(false);
  const [dims, setDims] = useState<2 | 3>(3);
  const [autoRotate, setAutoRotate] = useState(false);
  const [bloomOn, setBloomOn] = useState(true);
  const [status, setStatus] = useState("");

  // Filter sumber input (sidebar) → node/edge yang tampil.
  const { nodes, edges } = useMemo(() => {
    const ns = (data?.nodes ?? []).filter((n) => sources.includes(n.source));
    const ids = new Set(ns.map((n) => n.id));
    const es = (data?.edges ?? []).filter((e) => sources.includes(e.source) && ids.has(e.sourceNode) && ids.has(e.targetNode));
    return { nodes: ns, edges: es };
  }, [data, sources]);

  // Analitik power map: skor pengaruh, peringkat, derajat, klaster.
  const analysis = useMemo(() => {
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
  }, [nodes, edges]);

  const nodeById = useMemo(() => new Map((data?.nodes ?? []).map((n) => [n.id, n])), [data]);
  const selected = selectedId ? nodeById.get(selectedId) : undefined;
  const big = nodes.length > BIG_NODES;

  const delNode = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/network/nodes/${id}`),
    onSuccess: async () => {
      closeDetail();
      setSelectedId(null);
      await qc.invalidateQueries({ queryKey: ["network", front] });
    },
    onError: (e: Error) => setStatus(e.message),
  });
  const delEdge = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/network/edges/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["network", front] }),
    onError: (e: Error) => setStatus(e.message),
  });

  /* ───────── Sorotan: pencarian, hover, seleksi ───────── */
  const searchRef = useRef(search);
  const applyHighlight = useCallback(() => {
    const g = graphRef.current;
    if (!g) return;
    const q = searchRef.current.trim().toLowerCase();
    const center = hoverRef.current ?? selectedRef.current;
    const focus = center ? new Set([center, ...(adjRef.current.get(center) ?? [])]) : null;
    for (const [id, v] of visualsRef.current) {
      const n = gNodesRef.current.get(id);
      const match = !q || (n?.dto.label.toLowerCase().includes(q) ?? false);
      const alpha = !match ? 0.1 : focus && !focus.has(id) ? 0.16 : 1;
      setVisualAlpha(v, alpha, id === selectedRef.current || id === hoverRef.current || (q !== "" && match));
    }
    const active = (l: GLink) => !focus || (focus.has(endId(l.source)) && focus.has(endId(l.target)) && (endId(l.source) === center || endId(l.target) === center));
    const bigE = g.graphData().links.length > BIG_EDGES;
    g.linkColor((l) => (active(l) ? EDGE_FX[l.dto.edgeType].color : "#1b2638"))
      .linkWidth((l) => EDGE_FX[l.dto.edgeType].width * (focus && active(l) ? 1.8 : 1))
      .linkDirectionalParticles((l) => (bigE || !active(l) ? 0 : EDGE_FX[l.dto.edgeType].particles + (focus ? 2 : 0)));
  }, []);

  useEffect(() => {
    searchRef.current = search;
    applyHighlight();
  }, [search, applyHighlight]);

  const flyTo = useCallback((id: string) => {
    const g = graphRef.current;
    const n = gNodesRef.current.get(id);
    if (!g || !n || n.x === undefined) return;
    const { x = 0, y = 0, z = 0 } = n;
    const dist = 110;
    const len = Math.hypot(x, y, z) || 1;
    const r = 1 + dist / len;
    g.cameraPosition(dims === 2 ? { x, y, z: dist * 2.2 } : { x: x * r, y: y * r, z: z * r }, { x, y, z }, 1100);
  }, [dims]);

  const select = useCallback(
    (id: string, fly = true) => {
      setSelectedId(id);
      selectedRef.current = id;
      setMenu(null);
      openDetail();
      applyHighlight();
      if (fly) flyTo(id);
    },
    [openDetail, applyHighlight, flyTo],
  );
  const live = useRef({ select, canWrite });
  useEffect(() => {
    live.current = { select, canWrite };
  });

  // Drawer ditutup → lepaskan sorotan seleksi.
  const detailOpen = useUiStore((s) => s.detailOpen);
  useEffect(() => {
    if (!detailOpen && selectedRef.current) {
      selectedRef.current = null;
      applyHighlight();
    }
  }, [detailOpen, applyHighlight]);
  useEffect(() => closeDetail, [closeDetail]);

  /* ───────── Inisialisasi WebGL (sekali, client-only) ───────── */
  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let ro: ResizeObserver | null = null;
    let backdrop: ThreeNS.Group | null = null;
    const host = hostRef.current;
    const visuals = visualsRef.current;

    (async () => {
      const [{ default: ForceGraph3D }, T, { default: SpriteText }, { UnrealBloomPass }] = await Promise.all([
        import("3d-force-graph"),
        import("three"),
        import("three-spritetext"),
        import("three/examples/jsm/postprocessing/UnrealBloomPass.js"),
      ]);
      if (cancelled || !host) return;

      let g: Graph;
      try {
        g = new ForceGraph3D(host, { controlType: "orbit", rendererConfig: { antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" } }) as unknown as Graph;
      } catch {
        setWebglError(true);
        return;
      }

      g.backgroundColor("#03050b")
        .showNavInfo(false)
        .width(host.clientWidth)
        .height(host.clientHeight)
        .nodeId("id")
        .linkSource("source")
        .linkTarget("target")
        .nodeThreeObjectExtend(false)
        .linkOpacity(0.6)
        .linkResolution(10)
        .linkCurvature((l) => EDGE_FX[l.dto.edgeType].curve)
        .linkDirectionalArrowLength(3.2)
        .linkDirectionalArrowRelPos(0.96)
        .linkDirectionalArrowColor((l) => EDGE_FX[l.dto.edgeType].color)
        .linkDirectionalParticleSpeed((l) => EDGE_FX[l.dto.edgeType].speed)
        .linkDirectionalParticleWidth(1.9)
        .linkDirectionalParticleColor((l) => EDGE_FX[l.dto.edgeType].color)
        .cooldownTime(9000)
        .onNodeClick((n) => live.current.select(n.id))
        .onNodeRightClick((n, ev) => {
          const box = host.getBoundingClientRect();
          setTip(null);
          setMenu({ x: ev.clientX - box.left, y: ev.clientY - box.top, id: n.id });
        })
        .onNodeHover((n) => {
          hoverRef.current = n?.id ?? null;
          host.style.cursor = n ? "pointer" : "grab";
          setTip(n ? { ...pointerRef.current, w: host.clientWidth, id: n.id } : null);
          applyHighlight();
        })
        .onBackgroundClick(() => setMenu(null))
        // Node yang digeser dipaku di posisinya (layout 3D tidak disimpan ke DB).
        .onNodeDragEnd((n) => {
          n.fx = n.x;
          n.fy = n.y;
          n.fz = n.z;
        });

      (g.d3Force("charge") as unknown as { strength: (v: number) => void } | undefined)?.strength(-150);
      (g.d3Force("link") as unknown as { distance: (fn: (l: GLink) => number) => void } | undefined)?.distance(
        (l) => 46 + (1 - Math.min(EDGE_FX[l.dto.edgeType].width, 1.6) / 1.6) * 30,
      );

      const scene = g.scene();
      backdrop = buildBackdrop(T);
      scene.add(backdrop);
      const key = new T.PointLight("#67e8f9", 2.2, 0, 0);
      key.position.set(220, 260, 320);
      scene.add(key);
      const rim = new T.PointLight("#a78bfa", 1.6, 0, 0);
      rim.position.set(-300, -200, -150);
      scene.add(rim);

      const size = new T.Vector2(host.clientWidth, host.clientHeight);
      // Bloom halus: ambang tinggi agar hanya inti node yang berpendar, teks & label tetap tajam.
      const bloom = new UnrealBloomPass(size, 0.4, 0.3, 0.82);
      g.postProcessingComposer().addPass(bloom);

      const ctl = g.controls() as OrbitControls;
      ctl.enableDamping = true;
      ctl.dampingFactor = 0.08;
      ctl.autoRotateSpeed = 0.55;
      g.cameraPosition({ x: 0, y: 0, z: 440 });

      // Animasi: cincin aktor utama berputar, halo seleksi berdenyut, kubah klaster mengikuti anggotanya.
      const loop = (t: number) => {
        raf = requestAnimationFrame(loop);
        for (const [id, v] of visuals) {
          if (v.ring) v.ring.rotation.z = t * 0.0012;
          v.shell.rotation.y = t * 0.0004;
          if (id === selectedRef.current) v.halo.scale.setScalar(v.baseHalo * (1.2 + Math.sin(t * 0.005) * 0.08));
        }
        for (const h of hullsRef.current) {
          let cx = 0, cy = 0, cz = 0, k = 0;
          for (const id of h.members) {
            const n = gNodesRef.current.get(id);
            if (n?.x === undefined) continue;
            cx += n.x;
            cy += n.y ?? 0;
            cz += n.z ?? 0;
            k++;
          }
          if (!k) continue;
          cx /= k; cy /= k; cz /= k;
          let r = 0;
          for (const id of h.members) {
            const n = gNodesRef.current.get(id);
            if (n?.x !== undefined) r = Math.max(r, Math.hypot(n.x - cx, (n.y ?? 0) - cy, (n.z ?? 0) - cz));
          }
          h.obj.position.set(cx, cy, cz);
          h.obj.scale.setScalar(r + 22);
        }
      };
      raf = requestAnimationFrame(loop);

      ro = new ResizeObserver(() => {
        const w = host.clientWidth, h = host.clientHeight;
        if (w && h) {
          g.width(w).height(h);
          bloom.setSize(w, h);
        }
      });
      ro.observe(host);
      host.addEventListener("pointermove", (e) => {
        const box = host.getBoundingClientRect();
        pointerRef.current = { x: e.clientX - box.left, y: e.clientY - box.top };
      });
      host.addEventListener("contextmenu", (e) => e.preventDefault());

      graphRef.current = g;
      threeRef.current = { T, SpriteText, bloom };
      setReady(true);
    })().catch(() => setWebglError(true));

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      const g = graphRef.current;
      if (g) {
        const r = g.renderer();
        g.scene().traverse((o) => disposeObject(o));
        if (backdrop) disposeObject(backdrop);
        g._destructor();
        // Lepas konteks WebGL: browser membatasi jumlah konteks aktif.
        r.dispose();
        r.forceContextLoss();
        host?.replaceChildren();
      }
      visuals.clear();
      hullsRef.current = [];
      graphRef.current = null;
      threeRef.current = null;
      sigRef.current = "";
      setReady(false);
    };
  }, [applyHighlight]);

  /* ───────── Pembangun objek node (bergantung pada mode klaster & ukuran graf) ───────── */
  const rebuildNodes = useCallback(() => {
    const g = graphRef.current;
    const three = threeRef.current;
    if (!g || !three) return;
    for (const v of visualsRef.current.values()) disposeObject(v.group);
    visualsRef.current.clear();
    g.nodeThreeObject((n) => {
      const v = buildNodeVisual(three.T, three.SpriteText, n, {
        clusterMode: clustered,
        showLabel: !big || n.rank < 40,
        showHalo: !big || n.rank < 80,
      });
      visualsRef.current.set(n.id, v);
      return v.group;
    });
    applyHighlight();
  }, [clustered, big, applyHighlight]);

  /* ───────── Sinkronisasi data → graf (mempertahankan posisi node lama) ───────── */
  useEffect(() => {
    const g = graphRef.current;
    if (!g || !ready) return;
    const { power, rank, degree, cluster } = analysis;
    const sig = nodes.map((n) => `${n.id}:${n.label}:${n.nodeType}:${rank.get(n.id)}`).join("|") + "#" + edges.map((e) => e.id).join("|");

    const adj = new Map<string, Set<string>>();
    for (const e of edges) {
      if (!adj.has(e.sourceNode)) adj.set(e.sourceNode, new Set());
      if (!adj.has(e.targetNode)) adj.set(e.targetNode, new Set());
      adj.get(e.sourceNode)?.add(e.targetNode);
      adj.get(e.targetNode)?.add(e.sourceNode);
    }
    adjRef.current = adj;

    if (sig !== sigRef.current) {
      sigRef.current = sig;
      const prev = gNodesRef.current;
      const next = new Map<string, GNode>();
      const gnodes: GNode[] = nodes.map((dto) => {
        const old = prev.get(dto.id);
        const n: GNode = {
          id: dto.id,
          dto,
          power: power.get(dto.id) ?? 0,
          rank: rank.get(dto.id) ?? 999,
          degree: degree.get(dto.id) ?? 0,
          cluster: cluster.get(dto.id) ?? -1,
          ...(old ? { x: old.x, y: old.y, z: old.z, vx: old.vx, vy: old.vy, vz: old.vz, fx: old.fx, fy: old.fy, fz: old.fz } : {}),
        };
        next.set(dto.id, n);
        return n;
      });
      gNodesRef.current = next;
      const links: GLink[] = edges.map((e) => ({ id: e.id, source: e.sourceNode, target: e.targetNode, dto: e }));
      rebuildNodes();
      g.graphData({ nodes: gnodes, links });
      if (prev.size === 0 && gnodes.length) setTimeout(() => graphRef.current?.zoomToFit(900, 60), 1400);
    } else {
      // Data sama (mis. refetch berkala): cukup perbarui metadata, tanpa mengulang layout.
      for (const n of nodes) {
        const gn = gNodesRef.current.get(n.id);
        if (gn) gn.dto = n;
      }
      applyHighlight();
    }
    setStatus(`${nodes.length} node · ${edges.length} relasi`);
  }, [nodes, edges, analysis, ready, rebuildNodes, applyHighlight]);

  /* ───────── Mode klaster: warna per komponen + kubah transparan ───────── */
  useEffect(() => {
    const g = graphRef.current;
    const three = threeRef.current;
    if (!g || !three || !ready) return;
    rebuildNodes();
    const scene = g.scene();
    for (const h of hullsRef.current) {
      scene.remove(h.obj);
      disposeObject(h.obj);
    }
    hullsRef.current = clustered
      ? analysis.groups.map((members, i) => {
          const obj = buildHull(three.T, CLUSTER_PALETTE[i % CLUSTER_PALETTE.length]);
          scene.add(obj);
          return { obj, members };
        })
      : [];
  }, [clustered, analysis.groups, ready, rebuildNodes]);

  /* ───────── Opsi tampilan ───────── */
  useEffect(() => {
    const g = graphRef.current;
    if (!g || !ready) return;
    const ctl = g.controls() as OrbitControls;
    ctl.autoRotate = autoRotate && dims === 3;
  }, [autoRotate, dims, ready]);

  useEffect(() => {
    const t = threeRef.current;
    if (t && ready) t.bloom.enabled = bloomOn;
  }, [bloomOn, ready]);

  useEffect(() => {
    const g = graphRef.current;
    if (!g || !ready) return;
    if (g.numDimensions() === dims) return;
    for (const n of gNodesRef.current.values()) n.fz = undefined;
    g.numDimensions(dims);
    const ctl = g.controls() as OrbitControls;
    ctl.enableRotate = dims === 3;
    g.cameraPosition({ x: 0, y: 0, z: 460 }, { x: 0, y: 0, z: 0 }, 900);
  }, [dims, ready]);

  const runMenu = (a: MenuAction, id: string) => {
    setMenu(null);
    const n = nodeById.get(id);
    if (a === "detail") select(id);
    else if (a === "focus") flyTo(id);
    else if (a === "edit" && n) setModal({ kind: "node-edit", node: n });
    else if (a === "edge") setModal({ kind: "edge", from: id });
    else if (a === "delete" && n && window.confirm(`Hapus node “${n.label}” beserta relasinya?`)) delNode.mutate(n.id);
  };

  const zoom = (f: number) => {
    const g = graphRef.current;
    if (!g) return;
    const ctl = g.controls() as OrbitControls;
    const p = g.cameraPosition();
    const t = ctl.target;
    g.cameraPosition({ x: t.x + (p.x - t.x) * f, y: t.y + (p.y - t.y) * f, z: t.z + (p.z - t.z) * f }, { x: t.x, y: t.y, z: t.z }, 450);
  };
  const exportPng = () => {
    const c = graphRef.current?.renderer().domElement;
    if (c) download(`power-map-${front}.png`, c.toDataURL("image/png"));
  };
  const exportSvg = () => {
    const pos: Record<string, { x: number; y: number }> = {};
    for (const n of gNodesRef.current.values()) if (n.x !== undefined) pos[n.id] = { x: n.x, y: n.y ?? 0 };
    const svg = graphToSvg(nodes, edges, pos);
    if (!svg) return;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    download(`power-map-${front}.svg`, url);
    URL.revokeObjectURL(url);
  };
  const fullscreen = () => {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen();
  };
  const unpinAll = () => {
    for (const n of gNodesRef.current.values()) n.fx = n.fy = n.fz = undefined;
    graphRef.current?.d3ReheatSimulation();
  };

  const connections = selected ? (data?.edges ?? []).filter((e) => e.sourceNode === selected.id || e.targetNode === selected.id) : [];
  const top = analysis.ranked.slice(0, 6);
  const tipNode = tip ? nodeById.get(tip.id) : undefined;
  const pct = (id: string) => Math.round((analysis.power.get(id) ?? 0) * 100);

  if (isError)
    return (
      <div className="surface max-w-xl">
        <EmptyState icon="hub" title="Graf jaringan tidak dapat dimuat" action={<button type="button" onClick={() => refetch()} className={cn(btnPrimary, "mt-gutter-sm")}>Coba lagi</button>} />
      </div>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-gutter-lg">
      <div role="toolbar" aria-label="Toolbar power map" className="surface flex flex-wrap items-center gap-gutter-sm px-gutter-md py-gutter-sm">
        {canWrite && (
          <>
            <button type="button" className={cn(btnPrimary, "h-9 py-0")} onClick={() => setModal({ kind: "node" })}>
              <span className="material-symbols-outlined text-[19px]" aria-hidden="true">add_circle</span>Node
            </button>
            <button type="button" className={btnTool} disabled={nodes.length < 2} onClick={() => setModal({ kind: "edge" })}>
              <span className="material-symbols-outlined text-[19px]" aria-hidden="true">share</span>Relasi
            </button>
            <span className="mx-1 h-6 w-px bg-white/10" aria-hidden="true" />
          </>
        )}
        <div className="inline-flex rounded-lg border border-white/10 p-0.5" role="group" aria-label="Dimensi">
          {([3, 2] as const).map((d) => (
            <button key={d} type="button" aria-pressed={dims === d} onClick={() => setDims(d)} className={cn("rounded-md px-3 py-1 font-mono text-[12px] transition-colors", dims === d ? "bg-dark-primary/15 text-dark-primary" : "text-dark-on-surface-variant hover:text-dark-on-surface")}>
              {d}D
            </button>
          ))}
        </div>
        <button type="button" className={btnTool} aria-pressed={clustered} onClick={() => setClustered((v) => !v)}>
          <span className="material-symbols-outlined text-[19px]" aria-hidden="true">bubble_chart</span>Klaster
        </button>
        <button type="button" className={btnTool} aria-pressed={autoRotate} disabled={dims === 2} onClick={() => setAutoRotate((v) => !v)}>
          <span className="material-symbols-outlined text-[19px]" aria-hidden="true">360</span>Orbit
        </button>
        <button type="button" className={btnTool} aria-pressed={bloomOn} onClick={() => setBloomOn((v) => !v)}>
          <span className="material-symbols-outlined text-[19px]" aria-hidden="true">flare</span>Glow
        </button>
        <span className="mx-1 h-6 w-px bg-white/10" aria-hidden="true" />
        <button type="button" className={btnTool} aria-label="Perbesar" onClick={() => zoom(0.7)}><span className="material-symbols-outlined text-[19px]" aria-hidden="true">zoom_in</span></button>
        <button type="button" className={btnTool} aria-label="Perkecil" onClick={() => zoom(1.4)}><span className="material-symbols-outlined text-[19px]" aria-hidden="true">zoom_out</span></button>
        <button type="button" className={btnTool} onClick={() => graphRef.current?.zoomToFit(800, 50)}><span className="material-symbols-outlined text-[19px]" aria-hidden="true">fit_screen</span>Fit</button>
        <button type="button" className={btnTool} onClick={unpinAll} title="Lepas semua node yang dipaku lalu susun ulang"><span className="material-symbols-outlined text-[19px]" aria-hidden="true">restart_alt</span>Susun</button>
        <div className="ml-auto flex items-center gap-gutter-sm">
          <button type="button" className={btnTool} onClick={exportPng}><span className="material-symbols-outlined text-[19px]" aria-hidden="true">image</span>PNG</button>
          <button type="button" className={btnTool} onClick={exportSvg}><span className="material-symbols-outlined text-[19px]" aria-hidden="true">polyline</span>SVG</button>
          <button type="button" className={btnTool} aria-label="Layar penuh" onClick={fullscreen}><span className="material-symbols-outlined text-[19px]" aria-hidden="true">fullscreen</span></button>
        </div>
      </div>

      <div ref={wrapRef} className="surface hud relative min-h-[620px] flex-1 overflow-hidden !rounded-2xl bg-[#03050b]">
        <div ref={hostRef} className="absolute inset-0 cursor-grab" role="img" aria-label={`Power map ${FRONT_META[front].label}: ${nodes.length} node, ${edges.length} relasi. Gunakan daftar entitas di bawah untuk navigasi keyboard.`} />
        {/* Vignette & scanline dekoratif (tidak menangkap klik). */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(2,4,10,0.75))]" aria-hidden="true" />

        {(isPending || (!ready && !webglError)) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-gutter-md bg-[#03050b]">
            <Skeleton className="absolute inset-0 !rounded-none opacity-40" />
            <span className="relative font-mono text-[11px] tracking-[0.2em] text-dark-primary">MENGINISIALISASI POWER MAP…</span>
          </div>
        )}
        {webglError && <div className="absolute inset-0 flex items-center justify-center"><EmptyState icon="videogame_asset_off" title="WebGL tidak tersedia" description="Browser atau GPU ini tidak mendukung WebGL. Gunakan daftar entitas di bawah." /></div>}
        {!isPending && ready && nodes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <EmptyState icon="hub" title={(data?.nodes.length ?? 0) > 0 ? "Semua node tersaring" : "Belum ada node"} description={(data?.nodes.length ?? 0) > 0 ? "Aktifkan sumber input di sidebar." : canWrite ? "Klik “Node” untuk memulai." : "Belum ada data pada front ini."} />
          </div>
        )}

        {/* HUD statistik */}
        <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-2">
          <div className="flex items-center gap-2 font-mono text-[10.5px] tracking-[0.2em] text-dark-primary">
            <span className="pulse-dot !bg-cyan-300 after:!border-cyan-300" aria-hidden="true" /> POWER MAP · {FRONT_META[front].label.toUpperCase()}
          </div>
          <div className="grid grid-cols-4 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 backdrop-blur-md">
            {[
              { l: "NODE", v: nodes.length },
              { l: "RELASI", v: edges.length },
              { l: "KLASTER", v: analysis.groups.length },
              { l: "DENSITAS", v: `${Math.round(analysis.density * 100)}%` },
            ].map((s) => (
              <div key={s.l} className="flex flex-col bg-[#060a14]/85 px-3 py-2">
                <span className="font-mono text-[9.5px] tracking-[0.16em] text-dark-on-surface-variant">{s.l}</span>
                <span className="font-display text-[18px] font-semibold tabular-nums text-dark-on-surface">{s.v}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Peringkat pengaruh */}
        {top.length > 0 && (
          <section aria-label="Peringkat pengaruh" className="absolute right-4 top-4 w-64 overflow-hidden rounded-xl border border-white/10 bg-[#060a14]/80 backdrop-blur-md">
            <header className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2">
              <span className="font-mono text-[10px] tracking-[0.18em] text-dark-primary">PERINGKAT PENGARUH</span>
              <span className="material-symbols-outlined text-[16px] text-dark-on-surface-variant" aria-hidden="true">military_tech</span>
            </header>
            <ol className="flex flex-col p-1.5">
              {top.map((n, i) => (
                <li key={n.id}>
                  <button type="button" onClick={() => select(n.id)} className="group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/[0.06]">
                    <span className={cn("w-4 font-mono text-[11px] tabular-nums", i < 3 ? "text-dark-primary" : "text-dark-outline")}>{i + 1}</span>
                    <ShapeGlyph type={n.nodeType} color={NODE_STYLE[n.nodeType].color} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[12.5px] text-dark-on-surface">{n.label}</span>
                      <span className="mt-0.5 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                        <span className="block h-full rounded-full bg-gradient-to-r from-cyan-500 to-violet-400" style={{ width: `${pct(n.id)}%` }} />
                      </span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-dark-on-surface-variant">{pct(n.id)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Legenda */}
        <div className="pointer-events-none absolute bottom-4 left-4 flex gap-4 rounded-xl border border-white/10 bg-[#060a14]/80 px-3 py-2.5 backdrop-blur-md" aria-label="Legenda">
          <ul className="flex flex-col gap-1">
            {Object.entries(NODE_STYLE).map(([k, v]) => (
              <li key={k} className="flex items-center gap-2 font-mono text-[10.5px] text-dark-on-surface-variant">
                <ShapeGlyph type={k as NetworkNodeDto["nodeType"]} color={v.color} />{v.label}
              </li>
            ))}
          </ul>
          <ul className="flex flex-col gap-1 border-l border-white/10 pl-4">
            {Object.entries(EDGE_FX).map(([k, v]) => (
              <li key={k} className="flex items-center gap-2 font-mono text-[10.5px] text-dark-on-surface-variant">
                <span className="relative inline-block w-6" style={{ height: Math.max(1.5, v.width * 2) }} aria-hidden="true">
                  <span className="absolute inset-0 rounded-full" style={{ background: v.color, opacity: 0.7 }} />
                  {Array.from({ length: Math.min(v.particles, 4) }).map((_, i) => (
                    <span key={i} className="absolute top-1/2 h-1 w-1 -translate-y-1/2 rounded-full bg-white" style={{ left: `${(i + 1) * 18}%` }} />
                  ))}
                </span>
                {EDGE_STYLE[k as keyof typeof EDGE_STYLE].label}
              </li>
            ))}
          </ul>
        </div>

        <div className="pointer-events-none absolute bottom-4 right-4 flex flex-col items-end gap-1 font-mono text-[10px] tracking-[0.12em] text-dark-outline">
          <span>{dims === 3 ? "SERET: PUTAR · KANAN-SERET: GESER · SCROLL: ZOOM" : "SERET: GESER · SCROLL: ZOOM"}</span>
          <span>KLIK NODE: FOKUS · KLIK-KANAN: MENU · SERET NODE: PAKU</span>
          <span aria-live="polite" className="text-dark-on-surface-variant">{status}</span>
        </div>

        {tip && tipNode && !menu && (
          <div className="pointer-events-none absolute z-10 max-w-64 rounded-xl border border-white/10 bg-[#070b16]/95 px-3 py-2 shadow-2xl backdrop-blur" style={{ left: Math.min(tip.x + 16, tip.w - 270), top: tip.y + 16 }}>
            <div className="flex items-center gap-2">
              <ShapeGlyph type={tipNode.nodeType} color={NODE_STYLE[tipNode.nodeType].color} />
              <span className="truncate font-display text-[14px] font-semibold text-dark-on-surface">{tipNode.label}</span>
            </div>
            <div className="mt-1 grid grid-cols-3 gap-2 font-mono text-[10.5px] text-dark-on-surface-variant">
              <span>PENGARUH<br /><b className="text-[13px] text-dark-primary">{pct(tipNode.id)}</b></span>
              <span>KONEKSI<br /><b className="text-[13px] text-dark-on-surface">{analysis.degree.get(tipNode.id) ?? 0}</b></span>
              <span>RANK<br /><b className="text-[13px] text-dark-on-surface">#{(analysis.rank.get(tipNode.id) ?? 0) + 1}</b></span>
            </div>
          </div>
        )}

        {menu && (
          <ul role="menu" style={{ left: menu.x, top: menu.y }} className="animate-fade-up absolute z-20 min-w-52 overflow-hidden rounded-xl border border-white/10 bg-[#0a1020]/95 p-1 text-body-sm shadow-2xl backdrop-blur-xl">
            {MENU_ITEMS.filter((i) => !i.write || canWrite).map((i) => (
              <li key={i.t} role="none">
                <button role="menuitem" type="button" onClick={() => runMenu(i.a, menu.id)} className={cn("flex w-full items-center gap-gutter-sm rounded-lg px-gutter-md py-2 text-left transition-colors", i.danger ? "text-red-200 hover:bg-red-500/15" : "text-dark-on-surface hover:bg-white/[0.07]")}>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{i.icon}</span>{i.t}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Alternatif aksesibel untuk kanvas WebGL: daftar entitas yang dapat difokus keyboard. */}
      <details className="surface group p-gutter-lg">
        <summary className="flex cursor-pointer list-none items-center justify-between font-display text-[15px] font-semibold text-dark-on-surface">
          <span className="flex items-center gap-gutter-sm"><span className="material-symbols-outlined text-[20px] text-dark-primary" aria-hidden="true">format_list_bulleted</span>Daftar Entitas ({nodes.length})</span>
          <span className="material-symbols-outlined text-dark-on-surface-variant transition-transform group-open:rotate-180" aria-hidden="true">expand_more</span>
        </summary>
        <ul className="mt-gutter-md grid max-h-56 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          {analysis.ranked.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => select(n.id)} className="flex w-full items-center gap-2 truncate rounded-lg px-gutter-sm py-1.5 text-left text-body-sm text-dark-on-surface-variant transition-colors hover:bg-white/[0.05] hover:text-dark-on-surface">
                <ShapeGlyph type={n.nodeType} color={NODE_STYLE[n.nodeType].color} />
                <span className="truncate">{n.label}</span>
                <span className="ml-auto font-mono text-[10.5px] text-dark-outline">{pct(n.id)}</span>
              </button>
            </li>
          ))}
        </ul>
      </details>

      <DetailSidebar title={selected ? selected.label : "Detail Node"}>
        {selected && (
          <div className="flex flex-col gap-gutter-xl">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-label text-label-sm text-dark-on-surface">
                <ShapeGlyph type={selected.nodeType} color={NODE_STYLE[selected.nodeType].color} />{NODE_TYPE_LABEL[selected.nodeType]}
              </span>
              <SourceBadge source={selected.source} />
              <ClassificationBadge level={selected.classification} />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { l: "Pengaruh", v: `${pct(selected.id)}`, accent: true },
                { l: "Koneksi", v: analysis.degree.get(selected.id) ?? 0 },
                { l: "Rating", v: `${selected.reliability ?? "–"}${selected.infoQuality ?? "–"}` },
              ].map((s) => (
                <div key={s.l} className="rounded-xl border border-white/[0.07] bg-black/25 px-3 py-2">
                  <span className="eyebrow !text-[9.5px]">{s.l}</span>
                  <p className={cn("font-display text-[22px] font-semibold tabular-nums", s.accent ? "text-dark-primary" : "text-dark-on-surface")}>{s.v}</p>
                </div>
              ))}
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]" role="img" aria-label={`Skor pengaruh ${pct(selected.id)} dari 100`}>
              <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400 shadow-[0_0_12px_#22d3ee]" style={{ width: `${pct(selected.id)}%` }} />
            </div>

            {selected.description && <p className="whitespace-pre-wrap text-body-md leading-relaxed text-dark-on-surface">{selected.description}</p>}

            <section aria-label="Koneksi">
              <h3 className="eyebrow mb-gutter-sm">Koneksi ({connections.length})</h3>
              <ul className="flex flex-col gap-1.5">
                {connections.map((e) => {
                  const otherId = e.sourceNode === selected.id ? e.targetNode : e.sourceNode;
                  const other = nodeById.get(otherId);
                  return (
                    <li key={e.id} className="flex items-center justify-between gap-gutter-sm rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2">
                      <button type="button" onClick={() => other && select(other.id)} className="flex min-w-0 items-center gap-2 text-left">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: EDGE_FX[e.edgeType].color, boxShadow: `0 0 8px ${EDGE_FX[e.edgeType].color}` }} aria-hidden="true" />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-body-sm text-dark-on-surface">{other?.label ?? "?"}</span>
                          <span className="font-mono text-[10.5px] text-dark-on-surface-variant">{e.sourceNode === selected.id ? "→ keluar" : "← masuk"} · {EDGE_STYLE[e.edgeType].label}{e.label ? ` · ${e.label}` : ""}</span>
                        </span>
                      </button>
                      {canWrite && (
                        <button type="button" aria-label="Hapus relasi" onClick={() => window.confirm("Hapus relasi ini?") && delEdge.mutate(e.id)} className="rounded-md p-1 text-dark-on-surface-variant transition-colors hover:bg-red-500/10 hover:text-red-200">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                        </button>
                      )}
                    </li>
                  );
                })}
                {connections.length === 0 && <li className="text-body-sm">Belum ada koneksi.</li>}
              </ul>
            </section>

            {canWrite && (
              <div className="flex flex-wrap gap-gutter-sm">
                <button type="button" className={btnSecondary} onClick={() => setModal({ kind: "node-edit", node: selected })}>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>Edit
                </button>
                <button type="button" className={btnSecondary} onClick={() => setModal({ kind: "edge", from: selected.id })}>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">share</span>Relasi
                </button>
                <button type="button" className={btnDanger} onClick={() => window.confirm(`Hapus node “${selected.label}” beserta relasinya?`) && delNode.mutate(selected.id)}>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>Hapus
                </button>
              </div>
            )}
          </div>
        )}
      </DetailSidebar>

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modal?.kind === "node" ? "Tambah Node" : modal?.kind === "node-edit" ? "Edit Node" : "Tambah Relasi"}>
        {modal?.kind === "node" && <NodeForm front={front} clearance={clearance} onDone={() => setModal(null)} />}
        {modal?.kind === "node-edit" && <NodeForm front={front} clearance={clearance} node={modal.node} onDone={() => setModal(null)} />}
        {modal?.kind === "edge" && <EdgeForm front={front} clearance={clearance} nodes={data?.nodes ?? []} from={modal.from} to={modal.to} onDone={() => setModal(null)} />}
      </Modal>
    </div>
  );
}

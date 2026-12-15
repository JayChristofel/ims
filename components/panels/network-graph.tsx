"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Network, NodeOptions } from "vis-network/standalone";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DetailSidebar } from "@/components/layout/detail-sidebar";
import { EdgeForm } from "@/components/forms/edge-form";
import { btnPrimary, btnSecondary } from "@/components/forms/fields";
import { NODE_TYPE_LABEL, NodeForm } from "@/components/forms/node-form";
import { ClassificationBadge, SourceBadge } from "@/components/shared/badges";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { apiDelete, apiPatch } from "@/lib/client-api";
import type { Classification, Front, NetworkNodeDto } from "@/lib/domain";
import { FRONT_META } from "@/lib/domain";
import { connectedComponents, download, EDGE_STYLE, graphToSvg, NODE_STYLE } from "@/lib/graph";
import { useNetwork } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

type ModalState =
  | { kind: "node" }
  | { kind: "node-edit"; node: NetworkNodeDto }
  | { kind: "edge"; from?: string; to?: string }
  | null;

const CLUSTER_BG: Record<Front, string> = { politik: "#5516be", bersenjata: "#930013", clandestine: "#653e00" };

const toolBtn =
  "inline-flex h-9 items-center gap-gutter-xs rounded border border-dark-outline-variant bg-dark-surface-container-high px-gutter-md font-label text-label-lg text-dark-on-surface transition-colors duration-150 hover:bg-dark-surface-container-highest disabled:opacity-50";

export function NetworkGraph({ front, clearance, canWrite }: { front: Front; clearance: Classification; canWrite: boolean }) {
  const qc = useQueryClient();
  const { data, isPending, isError, refetch } = useNetwork(front);
  const sources = useUiStore((s) => s.sources);
  const search = useUiStore((s) => s.search);
  const openDetail = useUiStore((s) => s.openDetail);
  const closeDetail = useUiStore((s) => s.closeDetail);

  const containerRef = useRef<HTMLDivElement>(null);
  const netRef = useRef<Network | null>(null);
  const [ready, setReady] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; id: string } | null>(null);
  const [clustered, setClustered] = useState(false);
  const [status, setStatus] = useState("");

  // Filter sumber input (sidebar) → node/edge yang tampil.
  const { nodes, edges } = useMemo(() => {
    const ns = (data?.nodes ?? []).filter((n) => sources.includes(n.source));
    const ids = new Set(ns.map((n) => n.id));
    const es = (data?.edges ?? []).filter((e) => sources.includes(e.source) && ids.has(e.sourceNode) && ids.has(e.targetNode));
    return { nodes: ns, edges: es };
  }, [data, sources]);

  const nodeById = useMemo(() => new Map((data?.nodes ?? []).map((n) => [n.id, n])), [data]);
  const selected = selectedId ? nodeById.get(selectedId) : undefined;

  // Callback terbaru untuk handler vis (hindari re-create network).
  const live = useRef({ canWrite, nodeById });
  useEffect(() => {
    live.current = { canWrite, nodeById };
  });

  const savePos = useMutation({
    mutationFn: ({ id, x, y }: { id: string; x: number; y: number }) => apiPatch(`/api/network/nodes/${id}`, { positionX: x, positionY: y }),
  });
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

  const select = useCallback(
    (id: string) => {
      setSelectedId(id);
      setMenu(null);
      openDetail();
    },
    [openDetail],
  );
  const selectRef = useRef(select);
  useEffect(() => {
    selectRef.current = select;
  });

  // Tutup drawer saat meninggalkan panel.
  useEffect(() => closeDetail, [closeDetail]);

  // Inisialisasi vis-network sekali (client-only, di-import dinamis).
  useEffect(() => {
    let cancelled = false;
    let net: Network | undefined;
    (async () => {
      const vis = await import("vis-network/standalone");
      if (cancelled || !containerRef.current) return;
      const dsNodes = new vis.DataSet<Record<string, unknown>>([]);
      const dsEdges = new vis.DataSet<Record<string, unknown>>([]);
      net = new vis.Network(containerRef.current, { nodes: dsNodes, edges: dsEdges }, {
        autoResize: true,
        interaction: { hover: true, tooltipDelay: 200, multiselect: false, keyboard: { enabled: true, bindToWindow: false } },
        nodes: { borderWidth: 2, size: 16, font: { color: "#e2e8f0", size: 13, face: "Inter, sans-serif" } },
        edges: { color: { color: "#64748b", highlight: "#8ed5ff", hover: "#8ed5ff" }, arrows: { to: { enabled: true, scaleFactor: 0.6 } }, smooth: false, font: { color: "#94a3b8", size: 11, strokeWidth: 0 } },
        physics: { solver: "forceAtlas2Based", forceAtlas2Based: { gravitationalConstant: -60, springLength: 110 }, stabilization: { iterations: 250, updateInterval: 50 } },
        layout: { improvedLayout: false },
      });
      net.on("stabilizationIterationsDone", () => net?.setOptions({ physics: { enabled: false } }));
      net.on("doubleClick", (p: { nodes: string[] }) => {
        const id = p.nodes[0];
        if (id && !id.startsWith("cluster:")) selectRef.current(id);
        else if (id) net?.openCluster(id);
      });
      net.on("oncontext", (p: { event: MouseEvent; pointer: { DOM: { x: number; y: number } } }) => {
        p.event.preventDefault();
        const id = net?.getNodeAt(p.pointer.DOM) as string | undefined;
        const box = containerRef.current?.getBoundingClientRect();
        if (id && !String(id).startsWith("cluster:") && box) setMenu({ x: p.event.clientX - box.left, y: p.event.clientY - box.top, id: String(id) });
        else setMenu(null);
      });
      net.on("click", () => setMenu(null));
      net.on("dragEnd", (p: { nodes: string[] }) => {
        if (!live.current.canWrite || !net) return;
        const pos = net.getPositions(p.nodes);
        for (const id of p.nodes) if (pos[id] && live.current.nodeById.has(id)) savePos.mutate({ id, x: pos[id].x, y: pos[id].y });
      });
      netRef.current = net;
      setReady(true);
    })();
    return () => {
      cancelled = true;
      net?.destroy();
      netRef.current = null;
      setReady(false);
    };
    // savePos stabil (useMutation) — sengaja tidak jadi dependensi agar network tidak dibuat ulang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sinkronkan data → DataSet. Query pencarian meredupkan node yang tidak cocok.
  useEffect(() => {
    const net = netRef.current;
    if (!net || !ready) return;
    const body = (net as unknown as { body: { data: { nodes: { getIds(): string[]; update(i: unknown[]): void; remove(i: string[]): void }; edges: { getIds(): string[]; update(i: unknown[]): void; remove(i: string[]): void } } } }).body.data;
    const q = search.trim().toLowerCase();
    const big = edges.length > 800;

    body.nodes.remove(body.nodes.getIds().filter((id) => !nodes.some((n) => n.id === id)));
    body.edges.remove(body.edges.getIds().filter((id) => !edges.some((e) => e.id === id)));
    body.nodes.update(
      nodes.map((n) => {
        const st = NODE_STYLE[n.nodeType];
        const dim = q !== "" && !n.label.toLowerCase().includes(q);
        return {
          id: n.id,
          label: n.label,
          shape: st.shape,
          title: `${n.label} — ${st.label}`,
          opacity: dim ? 0.2 : 1,
          font: { color: dim ? "#475569" : "#e2e8f0" },
          color: { background: st.color, border: st.color, highlight: { background: st.color, border: "#8ed5ff" } },
          ...(n.positionX !== null && n.positionY !== null ? { x: n.positionX, y: n.positionY } : {}),
        };
      }),
    );
    body.edges.update(
      edges.map((e) => {
        const st = EDGE_STYLE[e.edgeType];
        return { id: e.id, from: e.sourceNode, to: e.targetNode, label: big ? undefined : (e.label ?? undefined), dashes: st.dashes, width: st.width, title: `${st.label}${e.label ? `: ${e.label}` : ""}` };
      }),
    );
    // Node baru tanpa posisi butuh fisika sebentar.
    if (nodes.some((n) => n.positionX === null)) {
      net.setOptions({ physics: { enabled: true } });
      net.stabilize(200);
    }
    setStatus(`${nodes.length} node, ${edges.length} relasi ditampilkan.`);
  }, [nodes, edges, search, ready]);

  // Cluster detection: gabungkan komponen terhubung berukuran ≥ 3.
  useEffect(() => {
    const net = netRef.current;
    if (!net || !ready) return;
    const groups = connectedComponents(nodes.map((n) => n.id), edges).filter((g) => g.length >= 3);
    // Buka klaster lama (jumlah komponen bisa berubah) sebelum membentuk ulang.
    for (let i = 0; i < groups.length + 10; i++) {
      try {
        net.openCluster(`cluster:${i}`);
      } catch {
        /* klaster tidak ada */
      }
    }
    if (!clustered) return;
    groups.forEach((g, i) => {
      const set = new Set(g);
      // `id` didukung runtime vis untuk clusterNodeProperties tetapi tidak ada di tipenya.
      const props = { id: `cluster:${i}`, label: `Klaster ${i + 1} (${g.length})`, shape: "database", color: { background: CLUSTER_BG[front], border: "#8ed5ff" }, font: { color: "#e2e8f0" } };
      net.cluster({
        joinCondition: (o: { id: string }) => set.has(o.id),
        clusterNodeProperties: props as NodeOptions,
      });
    });
  }, [clustered, nodes, edges, ready, front]);

  const zoom = (f: number) => {
    const net = netRef.current;
    if (net) net.moveTo({ scale: net.getScale() * f, animation: { duration: 150, easingFunction: "easeInOutQuad" } });
  };

  const exportPng = () => {
    const canvas = containerRef.current?.querySelector("canvas");
    if (canvas) download(`peta-jaringan-${front}.png`, canvas.toDataURL("image/png"));
  };
  const exportSvg = () => {
    const net = netRef.current;
    if (!net) return;
    const svg = graphToSvg(nodes, edges, net.getPositions(nodes.map((n) => n.id)));
    if (!svg) return;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    download(`peta-jaringan-${front}.svg`, url);
    URL.revokeObjectURL(url);
  };

  const connections = selected ? (data?.edges ?? []).filter((e) => e.sourceNode === selected.id || e.targetNode === selected.id) : [];

  if (isError)
    return (
      <div role="alert" className="flex max-w-xl flex-col gap-gutter-md rounded-md border border-dark-error-container bg-dark-surface-container p-gutter-xl">
        <p className="text-body-md text-dark-on-surface">Graf jaringan tidak dapat dimuat.</p>
        <button type="button" onClick={() => refetch()} className={cn(btnPrimary, "w-fit")}>Coba lagi</button>
      </div>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-gutter-md">
      <div role="toolbar" aria-label="Toolbar graf" className="flex flex-wrap items-center gap-gutter-sm">
        {canWrite && (
          <>
            <button type="button" className={cn(toolBtn, "border-dark-primary text-dark-primary")} onClick={() => setModal({ kind: "node" })}>
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">add_circle</span>Tambah Node
            </button>
            <button type="button" className={toolBtn} disabled={nodes.length < 2} onClick={() => setModal({ kind: "edge" })}>
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">share</span>Tambah Relasi
            </button>
          </>
        )}
        <button type="button" className={toolBtn} aria-label="Perbesar" onClick={() => zoom(1.3)}><span className="material-symbols-outlined text-headline-md" aria-hidden="true">zoom_in</span></button>
        <button type="button" className={toolBtn} aria-label="Perkecil" onClick={() => zoom(1 / 1.3)}><span className="material-symbols-outlined text-headline-md" aria-hidden="true">zoom_out</span></button>
        <button type="button" className={toolBtn} onClick={() => netRef.current?.fit({ animation: true })}><span className="material-symbols-outlined text-headline-md" aria-hidden="true">fit_screen</span>Fit</button>
        <button type="button" aria-pressed={clustered} className={cn(toolBtn, clustered && "border-dark-primary text-dark-primary")} onClick={() => setClustered((v) => !v)}>
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">workspaces</span>Klaster
        </button>
        <button type="button" className={toolBtn} onClick={exportPng}><span className="material-symbols-outlined text-headline-md" aria-hidden="true">image</span>PNG</button>
        <button type="button" className={toolBtn} onClick={exportSvg}><span className="material-symbols-outlined text-headline-md" aria-hidden="true">polyline</span>SVG</button>
        <span aria-live="polite" className="ml-auto font-mono text-mono-sm tabular-nums text-dark-on-surface-variant">{status}</span>
      </div>

      <div className="relative min-h-[500px] flex-1 overflow-hidden rounded-md border border-dark-outline-variant bg-dark-surface-container-lowest">
        <div ref={containerRef} className="absolute inset-0" role="img" aria-label={`Graf jaringan ${FRONT_META[front].label}: ${nodes.length} node, ${edges.length} relasi`} />
        {(isPending || !ready) && <Skeleton className="absolute inset-0" />}
        {!isPending && ready && nodes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-body-md text-dark-on-surface-variant">
            {(data?.nodes.length ?? 0) > 0 ? "Semua node tersaring oleh filter sumber." : canWrite ? "Belum ada node. Klik “Tambah Node” untuk memulai." : "Belum ada node pada front ini."}
          </div>
        )}

        {menu && (
          <ul role="menu" style={{ left: menu.x, top: menu.y }} className="absolute z-10 min-w-44 rounded-md border border-dark-outline-variant bg-dark-surface-container-high py-gutter-xs text-body-sm shadow-lg">
            {[
              { t: "Lihat Profil / Detail", icon: "badge", run: () => select(menu.id), show: true },
              { t: "Edit", icon: "edit", run: () => { const n = nodeById.get(menu.id); if (n) setModal({ kind: "node-edit", node: n }); setMenu(null); }, show: canWrite },
              { t: "Tambah Koneksi", icon: "share", run: () => { setModal({ kind: "edge", from: menu.id }); setMenu(null); }, show: canWrite },
              { t: "Hapus", icon: "delete", run: () => { const n = nodeById.get(menu.id); setMenu(null); if (n && window.confirm(`Hapus node “${n.label}” beserta relasinya?`)) delNode.mutate(n.id); }, show: canWrite },
            ].filter((i) => i.show).map((i) => (
              <li key={i.t} role="none">
                <button role="menuitem" type="button" onClick={i.run} className="flex w-full items-center gap-gutter-sm px-gutter-md py-gutter-sm text-left text-dark-on-surface hover:bg-dark-surface-container-highest">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">{i.icon}</span>{i.t}
                </button>
              </li>
            ))}
          </ul>
        )}

        <ul className="pointer-events-none absolute bottom-gutter-md left-gutter-md flex flex-col gap-gutter-xs rounded border border-dark-outline-variant bg-dark-surface-container/90 p-gutter-sm font-mono text-mono-sm text-dark-on-surface-variant" aria-label="Legenda">
          {Object.entries(NODE_STYLE).map(([k, v]) => (
            <li key={k} className="flex items-center gap-gutter-sm"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: v.color }} aria-hidden="true" />{v.label}</li>
          ))}
        </ul>
      </div>

      {/* Alternatif aksesibel untuk canvas: daftar entitas yang dapat difokus keyboard. */}
      <details className="rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-md">
        <summary className="cursor-pointer font-label text-label-lg text-dark-on-surface">Daftar Entitas ({nodes.length})</summary>
        <ul className="mt-gutter-sm grid max-h-48 grid-cols-1 gap-gutter-xs overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          {nodes.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => select(n.id)} className="w-full truncate rounded px-gutter-sm py-gutter-xs text-left text-body-sm text-dark-on-surface-variant hover:bg-dark-surface-container-high hover:text-dark-on-surface">
                {n.label} <span className="font-mono text-mono-sm">· {NODE_STYLE[n.nodeType].label}</span>
              </button>
            </li>
          ))}
        </ul>
      </details>

      <DetailSidebar title={selected ? selected.label : "Detail Node"}>
        {selected && (
          <div className="flex flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="rounded px-gutter-sm py-gutter-xs font-label text-label-sm text-dark-surface-container-lowest" style={{ background: NODE_STYLE[selected.nodeType].color }}>{NODE_TYPE_LABEL[selected.nodeType]}</span>
              <SourceBadge source={selected.source} />
              <ClassificationBadge level={selected.classification} />
              <span className="font-mono text-mono-sm tabular-nums text-dark-on-surface">{selected.reliability ?? "–"}{selected.infoQuality ?? "–"}</span>
            </div>
            {selected.description && <p className="whitespace-pre-wrap text-body-md text-dark-on-surface">{selected.description}</p>}
            <section aria-label="Koneksi">
              <h3 className="mb-gutter-sm font-mono text-mono-sm uppercase text-dark-on-surface-variant">Koneksi ({connections.length})</h3>
              <ul className="flex flex-col gap-gutter-xs">
                {connections.map((e) => {
                  const otherId = e.sourceNode === selected.id ? e.targetNode : e.sourceNode;
                  return (
                    <li key={e.id} className="flex items-center justify-between gap-gutter-sm rounded border border-dark-outline-variant bg-dark-surface-container-low px-gutter-md py-gutter-sm">
                      <span className="text-body-sm text-dark-on-surface">
                        <span className="font-mono text-mono-sm text-dark-primary">{e.sourceNode === selected.id ? "→" : "←"} {EDGE_STYLE[e.edgeType].label}</span>{" "}
                        {nodeById.get(otherId)?.label ?? "?"}
                      </span>
                      {canWrite && (
                        <button type="button" aria-label="Hapus relasi" onClick={() => window.confirm("Hapus relasi ini?") && delEdge.mutate(e.id)} className="text-dark-on-surface-variant hover:text-dark-error">
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">delete</span>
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
                <button type="button" className={btnSecondary} onClick={() => setModal({ kind: "node-edit", node: selected })}>Edit</button>
                <button type="button" className={btnSecondary} onClick={() => setModal({ kind: "edge", from: selected.id })}>Tambah Relasi</button>
                <button type="button" className={cn(btnSecondary, "text-dark-error")} onClick={() => window.confirm(`Hapus node “${selected.label}” beserta relasinya?`) && delNode.mutate(selected.id)}>Hapus</button>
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

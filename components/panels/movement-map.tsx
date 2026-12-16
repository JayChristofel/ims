"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { WaypointForm } from "@/components/forms/waypoint-form";
import { btnSecondary, btnTool, inputCls } from "@/components/forms/fields";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { apiDelete } from "@/lib/client-api";
import { SOURCE_META, type Classification, type Front, type WaypointDto } from "@/lib/domain";
import { circleRing, compassName, fmtCoord, haversineKm, projectNext } from "@/lib/geo";
import { useZoneLabel } from "@/lib/time";
import { arrowIcon, basemapStyle, cityDot, keepOverlays, transformRequest, type Basemap } from "@/lib/map-styles";
import { useNetwork, useProfiles, useWaypoints } from "@/lib/queries";
import { PERSON_COLORS, PickFromProfiling, QuickPersonForm, TrackedPersonsPanel, type PersonEntry } from "@/components/panels/tracked-persons";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import { Icon } from "@/components/ui/icon";
import { Toolbar } from "@/components/ui/toolbar";

type Mode = "view" | "add" | "route" | "geofence";
type Base = Basemap;
interface Geofence { id: number; center: { lat: number; lng: number }; radiusKm: number }

const FRONT_COLOR: Record<Front, string> = { politik: "#8b5cf6", bersenjata: "#ef4444", clandestine: "#f59e0b" };
const dtf = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

const shortDtf = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });

const toolBtn = btnTool;

/** Label di atas titik peta (DOM, sehingga tampil di semua basemap tanpa bergantung pada glyph gaya peta). */
function mapLabel(text: string, color: string, dim: boolean, dashed = false): HTMLDivElement {
  const el = document.createElement("div");
  el.textContent = text;
  el.style.cssText = `pointer-events:none;white-space:nowrap;font:600 10.5px var(--font-jetbrains-mono,monospace);color:#f8fafc;background:rgba(6,10,20,.88);border:1px ${dashed ? "dashed" : "solid"} ${color};border-radius:6px;padding:2px 6px;opacity:${dim ? 0.3 : 1}`;
  return el;
}

/** Titik milik satu orang, urut waktu. */
function byPersonSorted(list: WaypointDto[]): Map<string, WaypointDto[]> {
  const out = new Map<string, WaypointDto[]>();
  for (const w of list) if (w.entityId) out.set(w.entityId, [...(out.get(w.entityId) ?? []), w]);
  for (const items of out.values()) items.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  return out;
}

const emptyFc = (): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features: [] });

export function MovementMap({ front, clearance, canWrite }: { front: Front; clearance: Classification; canWrite: boolean }) {
  const qc = useQueryClient();
  const { data: waypoints, isPending, isError, refetch } = useWaypoints(front);
  const { data: graph } = useNetwork(front);
  const { data: profiles } = useProfiles(front, "", "");
  const sources = useUiStore((s) => s.sources);
  const searchParams = useSearchParams();
  const initialPerson = searchParams.get("person");

  // Rev 1.3 — pelacakan per orang. Default: orang yang punya jalur; ditambah pilihan pengguna, dikurangi yang dilepas.
  const [added, setAdded] = useState<string[]>(() => (initialPerson ? [initialPerson] : []));
  const [removed, setRemoved] = useState<string[]>([]);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [focus, setFocus] = useState<string | null>(initialPerson);
  const [dialog, setDialog] = useState<"pick" | "new" | null>(null);
  const [now] = useState(() => Date.now());

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>("view");
  const [base, setBase] = useState<Base>("satellite");
  const [styleTick, setStyleTick] = useState(0);
  // Basemap yang sedang terpasang di peta (dibaca saat inisialisasi & saat ganti gaya).
  const appliedBase = useRef<Base>(base);
  const [heat, setHeat] = useState(false);
  const [labels, setLabels] = useState(true);
  const [projection, setProjection] = useState(true);
  const zone = useZoneLabel();
  const mlRef = useRef<typeof import("maplibre-gl") | null>(null);
  const [pending, setPending] = useState<{ lat: number; lng: number } | null>(null);
  const [draft, setDraft] = useState<[number, number][]>([]);
  const [routes, setRoutes] = useState<[number, number][][]>([]);
  const [fences, setFences] = useState<Geofence[]>([]);
  const [radius, setRadius] = useState(5);
  const [error, setError] = useState<string | null>(null);

  // Semua orang (node person) di front ini, dengan profil & warna tetap per orang.
  const allPersons = useMemo<PersonEntry[]>(() => {
    const byNode = new Map((profiles ?? []).filter((p) => p.nodeId).map((p) => [p.nodeId!, p]));
    return (graph?.nodes ?? [])
      .filter((n) => n.nodeType === "person")
      .map((n, i) => ({ nodeId: n.id, label: n.label, profile: byNode.get(n.id) ?? null, color: PERSON_COLORS[i % PERSON_COLORS.length] }));
  }, [graph, profiles]);
  const trackedIds = useMemo(() => {
    const withTrack = new Set((waypoints ?? []).map((w) => w.entityId).filter((x): x is string => !!x));
    const ids = new Set([...withTrack, ...added]);
    for (const r of removed) ids.delete(r);
    return ids;
  }, [waypoints, added, removed]);
  const tracked = allPersons.filter((p) => trackedIds.has(p.nodeId));
  const colorOf = useMemo(() => new Map(allPersons.map((p) => [p.nodeId, p.color])), [allPersons]);
  const focusPerson = tracked.find((p) => p.nodeId === focus) ?? null;

  const track = (ids: string[]) => {
    setAdded((a) => [...new Set([...a, ...ids])]);
    setRemoved((r) => r.filter((x) => !ids.includes(x)));
  };
  const untrack = (id: string) => {
    setRemoved((r) => [...r, id]);
    setAdded((a) => a.filter((x) => x !== id));
    if (focus === id) setFocus(null);
  };

  const filtered = useMemo(() => (waypoints ?? []).filter((w) => sources.includes(w.source)), [waypoints, sources]);
  // Hanya waypoint milik orang yang dilacak & tidak disembunyikan.
  const visible = useMemo(() => filtered.filter((w) => w.entityId && trackedIds.has(w.entityId) && !hidden.has(w.entityId)), [filtered, trackedIds, hidden]);

  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  const radiusRef = useRef(radius);
  useEffect(() => {
    radiusRef.current = radius;
  }, [radius]);

  const changeMode = (m: Mode) => {
    setMode(m);
    if (m !== "route") setDraft([]);
  };

  const del = useMutation({
    meta: { success: "Waypoint dihapus.", errorToast: true },
    mutationFn: (id: string) => apiDelete(`/api/movement/waypoints/${id}`),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ["waypoints", front] }), qc.invalidateQueries({ queryKey: ["intel"] })]),
  });

  // Inisialisasi peta (client-only).
  useEffect(() => {
    let cancelled = false;
    let created: MlMap | undefined;
    (async () => {
      const ml = await import("maplibre-gl");
      mlRef.current = ml;
      if (cancelled || !containerRef.current) return;
      // Worker disajikan dari public/ (lihat scripts/copy-maplibre-worker.mjs); tanpa ini tile tidak pernah dirender.
      ml.setWorkerUrl(`${window.location.origin}/maplibre/maplibre-gl-worker.mjs`);
      // Gaya basemap awal; bila gaya vektor gagal dimuat (jaringan/CSP), jatuh ke satelit agar peta tetap tampil.
      let initialBase = appliedBase.current;
      const initialStyle = await basemapStyle(initialBase).catch(() => {
        initialBase = "satellite";
        setError("Gaya peta gagal dimuat; menampilkan citra satelit.");
        return basemapStyle("satellite");
      });
      if (cancelled || !containerRef.current) return;
      appliedBase.current = initialBase;
      const map = new ml.Map({
        container: containerRef.current,
        center: [118, -2],
        zoom: 4,
        attributionControl: { compact: true },
        style: initialStyle,
        transformRequest,
      });
      created = map;
      map.addControl(new ml.NavigationControl({ visualizePitch: false }), "top-right");
      map.addControl(new ml.ScaleControl({ unit: "metric" }), "bottom-right");
      // Gaya "dark" OpenFreeMap memakai ikon "circle-11" (penanda kota) yang tidak ada di sprite-nya: sediakan titik cyan.
      // MapLibre v6: listener "styleimagemissing" tidak bisa lagi menyuplai gambar; gunakan resolver.
      map.setMissingStyleImageResolver((id) => {
        if (id === "circle-11" && !map.hasImage(id)) map.addImage(id, cityDot(), { pixelRatio: 2 });
        // Panah arah gerak; dipasang ulang otomatis bila hilang setelah ganti basemap.
        if (id === "sas-arrow" && !map.hasImage(id)) map.addImage(id, arrowIcon(), { pixelRatio: 2 });
      });

      map.on("load", () => {
        for (const id of ["waypoints", "routes", "fences", "draft", "last-pos"]) map.addSource(id, { type: "geojson", data: emptyFc() });
        map.addLayer({ id: "heat", type: "heatmap", source: "waypoints", layout: { visibility: "none" }, paint: { "heatmap-radius": 28, "heatmap-intensity": 1.2, "heatmap-opacity": 0.8 } });
        map.addLayer({ id: "fence-fill", type: "fill", source: "fences", paint: { "fill-color": "#ef4444", "fill-opacity": 0.12 } });
        map.addLayer({ id: "fence-line", type: "line", source: "fences", paint: { "line-color": "#ef4444", "line-width": 2, "line-dasharray": [2, 2] } });
        // Jalur aktual per orang (garis utuh, warna orang) dan rute prediksi manual (putus-putus).
        const actual: ["==", ["get", string], string] = ["==", ["get", "kind"], "actual"];
        map.addLayer({ id: "routes-glow", type: "line", source: "routes", filter: actual, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 9, "line-opacity": ["case", ["get", "dim"], 0.04, 0.2], "line-blur": 4 } });
        map.addLayer({ id: "routes-line", type: "line", source: "routes", filter: actual, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 2.6, "line-opacity": ["case", ["get", "dim"], 0.22, 0.95] } });
        map.addLayer({ id: "pred-line", type: "line", source: "routes", filter: ["==", ["get", "kind"], "predicted"], paint: { "line-color": "#e2e8f0", "line-width": 2, "line-dasharray": [2, 2], "line-opacity": 0.85 } });
        map.addLayer({ id: "proj-line", type: "line", source: "routes", filter: ["==", ["get", "kind"], "projected"], paint: { "line-color": ["get", "color"], "line-width": 2.4, "line-dasharray": [1.5, 1.5], "line-opacity": ["case", ["get", "dim"], 0.2, 0.9] } });
        // Satu panah di tengah tiap segmen menunjukkan urutan/arah gerak.
        map.addLayer({ id: "route-arrows", type: "symbol", source: "routes", filter: ["==", ["get", "kind"], "leg"], layout: { "symbol-placement": "line-center", "icon-image": "sas-arrow", "icon-allow-overlap": true, "icon-ignore-placement": true }, paint: { "icon-opacity": ["case", ["get", "dim"], 0.25, 1] } });
        map.addLayer({ id: "draft-line", type: "line", source: "draft", paint: { "line-color": "#22c55e", "line-width": 2.5 } });
        map.addLayer({ id: "wp-glow", type: "circle", source: "waypoints", paint: { "circle-radius": 16, "circle-color": ["get", "color"], "circle-opacity": 0.28, "circle-blur": 1 } });
        map.addLayer({ id: "wp", type: "circle", source: "waypoints", paint: { "circle-radius": 6, "circle-color": ["get", "color"], "circle-opacity": ["case", ["get", "dim"], 0.3, 1], "circle-stroke-opacity": ["case", ["get", "dim"], 0.3, 1], "circle-stroke-width": ["case", ["get", "alert"], 3, 1.5], "circle-stroke-color": ["case", ["get", "alert"], "#ffffff", "#04060c"] } });
        // Posisi terakhir tiap orang: cincin besar berwarna orang.
        map.addLayer({ id: "last-ring", type: "circle", source: "last-pos", paint: { "circle-radius": 13, "circle-color": "rgba(0,0,0,0)", "circle-stroke-width": 2.5, "circle-stroke-color": ["get", "color"], "circle-stroke-opacity": ["case", ["get", "dim"], 0.25, 1] } });

        map.on("mouseenter", "wp", () => { if (modeRef.current === "view") map.getCanvas().style.cursor = "pointer"; });
        map.on("mouseleave", "wp", () => { map.getCanvas().style.cursor = modeRef.current === "view" ? "" : "crosshair"; });

        map.on("click", (e) => {
          const m = modeRef.current;
          const ll = { lat: e.lngLat.lat, lng: e.lngLat.lng };
          if (m === "add") {
            setPending(ll);
          } else if (m === "route") {
            setDraft((d) => [...d, [ll.lng, ll.lat]]);
          } else if (m === "geofence") {
            setFences((f) => [...f, { id: Date.now(), center: ll, radiusKm: radiusRef.current }]);
          } else {
            const f = map.queryRenderedFeatures(e.point, { layers: ["wp"] })[0];
            if (!f) return;
            const p = f.properties as Record<string, string>;
            const root = document.createElement("div");
            root.style.cssText = "font:12px Inter,sans-serif;color:#e2e8f0;max-width:240px;display:grid;gap:3px";
            const line = (label: string, value: string) => {
              const d = document.createElement("div");
              const b = document.createElement("strong");
              b.textContent = `${label}: `;
              d.append(b, document.createTextNode(value));
              root.append(d);
            };
            line("Waktu", p.time);
            if (p.order) line("Urutan", p.order);
            if (p.entity) line("Entitas", p.entity);
            line("Sumber", p.source);
            line("Koordinat", p.coord);
            if (p.desc) line("Deskripsi", p.desc);
            if (/^https?:\/\//i.test(p.evidence ?? "")) {
              const a = document.createElement("a");
              a.href = p.evidence;
              a.target = "_blank";
              a.rel = "noopener noreferrer";
              a.textContent = "Buka bukti ↗";
              root.append(a);
            }
            new ml.Popup({ closeButton: true, maxWidth: "260px" }).setLngLat(e.lngLat).setDOMContent(root).addTo(map);
          }
        });

        map.on("dblclick", () => {
          if (modeRef.current === "route") {
            setDraft((d) => {
              if (d.length >= 2) setRoutes((r) => [...r, d]);
              return [];
            });
          }
        });
        setReady(true);
      });
      mapRef.current = map;
    })();
    return () => {
      cancelled = true;
      created?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  // Cursor & double-click-zoom sesuai mode.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.getCanvas().style.cursor = mode === "view" ? "" : "crosshair";
    if (mode === "route") map.doubleClickZoom.disable();
    else map.doubleClickZoom.enable();
  }, [mode, ready]);

  // Ganti basemap: gaya baru dipasang lewat setStyle, overlay (waypoint/rute/zona/heatmap) dibawa serta.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || appliedBase.current === base) return;
    let cancelled = false;
    basemapStyle(base)
      .then((style) => {
        if (cancelled) return;
        map.setStyle(style, { transformStyle: keepOverlays });
        appliedBase.current = base;
        // Dorong ulang data overlay setelah gaya baru selesai dimuat.
        map.once("idle", () => setStyleTick((t) => t + 1));
      })
      .catch((e: Error) => setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [base, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setLayoutProperty("heat", "visibility", heat ? "visible" : "none");
  }, [heat, ready]);

  // Geofence: hitung waypoint di dalam zona.
  const fenceHits = useMemo(
    () => fences.map((f) => ({ f, hits: visible.filter((w) => haversineKm(f.center, { lat: w.latitude, lng: w.longitude }) <= f.radiusKm) })),
    [fences, visible],
  );
  const alertIds = useMemo(() => new Set(fenceHits.flatMap((x) => x.hits.map((w) => w.id))), [fenceHits]);

  // Dorong data ke source GeoJSON.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const set = (id: string, data: GeoJSON.FeatureCollection) => (map.getSource(id) as GeoJSONSource | undefined)?.setData(data);

    const tracks = byPersonSorted(visible);
    const order = new Map<string, string>();
    for (const list of tracks.values()) list.forEach((w, i) => order.set(w.id, `${i + 1} dari ${list.length}`));

    set("waypoints", {
      type: "FeatureCollection",
      features: visible.map((w: WaypointDto) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [w.longitude, w.latitude] },
        properties: {
          id: w.id,
          color: (w.entityId && colorOf.get(w.entityId)) || FRONT_COLOR[front],
          dim: !!focus && w.entityId !== focus,
          alert: alertIds.has(w.id),
          time: dtf.format(new Date(w.timestamp)),
          order: order.get(w.id) ?? "",
          entity: w.entityLabel ?? "",
          source: SOURCE_META[w.source].label,
          coord: `${fmtCoord(w.latitude)}, ${fmtCoord(w.longitude)}`,
          desc: w.description ?? "",
          evidence: w.evidenceUrl ?? "",
        },
      })),
    });

    // Rute per entitas (urut waktu), segmen untuk panah, perkiraan arah, dan rute prediksi manual.
    const lines: GeoJSON.Feature[] = [];
    const lastPos: GeoJSON.Feature[] = [];
    const lineFeature = (properties: GeoJSON.GeoJsonProperties, coordinates: [number, number][]): GeoJSON.Feature => ({ type: "Feature", properties, geometry: { type: "LineString", coordinates } });
    const lngLat = (w: WaypointDto): [number, number] => [w.longitude, w.latitude];
    for (const [id, list] of tracks) {
      const props = { color: colorOf.get(id) ?? FRONT_COLOR[front], dim: !!focus && id !== focus };
      const last = list[list.length - 1];
      lastPos.push({ type: "Feature", properties: props, geometry: { type: "Point", coordinates: lngLat(last) } });
      if (list.length < 2) continue;
      lines.push(lineFeature({ ...props, kind: "actual" }, list.map(lngLat)));
      list.slice(1).forEach((w, i) => lines.push(lineFeature({ ...props, kind: "leg" }, [lngLat(list[i]), lngLat(w)])));
      const next = projection ? projectNext(list.map((w) => ({ lat: w.latitude, lng: w.longitude }))) : null;
      if (next) {
        const leg: [number, number][] = [lngLat(last), [next.to.lng, next.to.lat]];
        lines.push(lineFeature({ ...props, kind: "projected" }, leg), lineFeature({ ...props, kind: "leg" }, leg));
      }
    }
    for (const r of routes) lines.push({ type: "Feature", properties: { kind: "predicted" }, geometry: { type: "LineString", coordinates: r } });
    set("routes", { type: "FeatureCollection", features: lines });
    set("last-pos", { type: "FeatureCollection", features: lastPos });

    set("fences", { type: "FeatureCollection", features: fences.map((f) => ({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [circleRing(f.center, f.radiusKm)] } })) });
    set("draft", { type: "FeatureCollection", features: draft.length >= 2 ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: draft } }] : [] });
  }, [visible, routes, fences, draft, alertIds, front, ready, styleTick, colorOf, focus, projection]);

  // Label tanggal + nomor urut di tiap titik, dan arah perkiraan di ujung jalur. Orang yang tidak difokuskan tampil redup.
  useEffect(() => {
    const map = mapRef.current, ml = mlRef.current;
    if (!map || !ml || !ready) return;
    const markers: Marker[] = [];
    const add = (el: HTMLElement, lng: number, lat: number, anchor: "bottom" | "top", dy: number) =>
      markers.push(new ml.Marker({ element: el, anchor, offset: [0, dy] }).setLngLat([lng, lat]).addTo(map));
    for (const [id, list] of byPersonSorted(visible)) {
      const color = colorOf.get(id) ?? FRONT_COLOR[front];
      const dim = !!focus && id !== focus;
      if (labels) list.forEach((w, i) => add(mapLabel(`${i + 1} · ${shortDtf.format(new Date(w.timestamp))}`, color, dim), w.longitude, w.latitude, "bottom", -11));
      const next = projection ? projectNext(list.map((w) => ({ lat: w.latitude, lng: w.longitude }))) : null;
      if (next) add(mapLabel(`Perkiraan: ${compassName(next.bearing)} ±${Math.round(next.distanceKm)} km`, color, dim, true), next.to.lng, next.to.lat, "top", 6);
    }
    return () => markers.forEach((m) => m.remove());
  }, [visible, colorOf, focus, front, labels, projection, ready]);

  // Fit ke data saat pertama kali dimuat, lalu ke jalur orang yang difokuskan.
  const fittedFor = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || fittedFor.current === focus) return;
    const pts = focus ? filtered.filter((w) => w.entityId === focus) : filtered;
    if (pts.length === 0) return;
    const first = fittedFor.current === undefined;
    fittedFor.current = focus;
    const lngs = pts.map((w) => w.longitude);
    const lats = pts.map((w) => w.latitude);
    map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 90, maxZoom: 12, duration: first ? 0 : 700 });
  }, [filtered, focus, ready]);

  const modes: { m: Mode; label: string; icon: string; write: boolean }[] = [
    { m: "view", label: "Jelajah", icon: "pan_tool", write: false },
    { m: "add", label: "Tambah Waypoint", icon: "add_location_alt", write: true },
    { m: "route", label: "Gambar Rute", icon: "route", write: false },
    { m: "geofence", label: "Geofence", icon: "radar", write: false },
  ];

  if (isError)
    return (
      <div role="alert" className="surface max-w-xl">
        <EmptyState icon="wrong_location" title="Data pergerakan tidak dapat dimuat" action={<button type="button" onClick={() => refetch()} className={btnSecondary}>Coba lagi</button>} />
      </div>
    );

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-gutter-lg xl:grid-cols-[290px_minmax(0,1fr)]">
      <TrackedPersonsPanel
        front={front}
        persons={tracked}
        waypoints={filtered}
        hidden={hidden}
        focus={focus}
        now={now}
        canWrite={canWrite}
        onFocus={(id) => { setFocus(id); if (!id && mode === "add") changeMode("view"); }}
        onToggleHidden={(id) => setHidden((h) => { const n = new Set(h); if (n.has(id)) n.delete(id); else n.add(id); return n; })}
        onUntrack={untrack}
        onPick={() => setDialog("pick")}
        onCreate={() => setDialog("new")}
      />
    <div className="flex min-h-0 min-w-0 flex-col gap-gutter-lg">
      <Toolbar label="Toolbar peta" scrollOnMobile>
        {modes.filter((x) => !x.write || canWrite).map((x) => (
          <button key={x.m} type="button" aria-pressed={mode === x.m} onClick={() => changeMode(x.m)} className={toolBtn}
            disabled={x.m === "add" && !focusPerson} title={x.m === "add" && !focusPerson ? "Pilih orang di panel kiri terlebih dahulu" : undefined}>
            <Icon name={x.icon} className="text-[18px]" />{x.label}
          </button>
        ))}
        <button type="button" aria-pressed={heat} onClick={() => setHeat((v) => !v)} className={toolBtn}>
          <Icon name="blur_on" className="text-[18px]" />Heatmap
        </button>
        <button type="button" aria-pressed={labels} onClick={() => setLabels((v) => !v)} className={toolBtn}>
          <Icon name="event" className="text-[18px]" />Tanggal
        </button>
        <button type="button" aria-pressed={projection} onClick={() => setProjection((v) => !v)} className={toolBtn}>
          <Icon name="trending_up" className="text-[18px]" />Proyeksi arah
        </button>
        <label className="flex items-center gap-gutter-sm">
          <span className="sr-only">Layer peta</span>
          <select value={base} onChange={(e) => setBase(e.target.value as Base)} className={cn(inputCls, "h-9 w-auto py-0")}>
            <option value="satellite">Satellite</option>
            <option value="dark">Taktis Gelap</option>
            <option value="street">Street</option>
            <option value="hybrid">Hybrid</option>
          </select>
        </label>
        {mode === "geofence" && (
          <label className="flex items-center gap-gutter-sm font-mono text-mono-sm text-dark-on-surface-variant">
            Radius (km)
            <input type="number" min={0.1} max={500} step={0.5} value={radius} onChange={(e) => setRadius(Math.max(0.1, Number(e.target.value) || 1))} className={cn(inputCls, "h-9 w-20 py-0")} />
          </label>
        )}
        {mode === "route" && draft.length > 0 && (
          <button type="button" className={toolBtn} onClick={() => { if (draft.length >= 2) setRoutes((r) => [...r, draft]); setDraft([]); }}>Selesai ({draft.length} titik)</button>
        )}
        {(routes.length > 0 || fences.length > 0) && (
          <button type="button" className={toolBtn} onClick={() => { setRoutes([]); setFences([]); setDraft([]); }}>Bersihkan rute &amp; zona</button>
        )}
        <span aria-live="polite" className="inline-flex sm:ml-auto items-center gap-gutter-xs rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-mono-sm tabular-nums text-dark-on-surface-variant">
          <Icon name="my_location" className="text-[16px] text-dark-primary" />
          {visible.length} waypoint · {tracked.length - [...hidden].filter((h) => trackedIds.has(h)).length} orang
        </span>
      </Toolbar>

      {mode === "add" && focusPerson && <p className="flex items-center gap-gutter-xs text-body-sm text-dark-on-surface-variant"><span className="h-2.5 w-2.5 rounded-full" style={{ background: focusPerson.color }} aria-hidden="true" />Klik peta untuk menambah waypoint <strong className="text-dark-on-surface">{focusPerson.label}</strong>.</p>}

      {mode === "route" && <p className="flex items-center gap-gutter-xs text-body-sm text-dark-on-surface-variant"><Icon name="info" className="text-[16px] text-dark-primary" />Klik untuk menambah titik; klik dua kali atau “Selesai” untuk mengakhiri. Rute prediksi hanya tersimpan selama sesi ini.</p>}
      {mode === "geofence" && <p className="flex items-center gap-gutter-xs text-body-sm text-dark-on-surface-variant"><Icon name="info" className="text-[16px] text-dark-primary" />Klik peta untuk menempatkan zona. Zona hanya berlaku selama sesi ini; peringatan muncul bila waypoint masuk zona.</p>}
      {error && <p role="alert" className="text-body-sm text-red-300">{error}</p>}

      <div className="surface hud relative min-h-[420px] flex-1 overflow-hidden !rounded-2xl bg-[#03050b] sm:min-h-[560px]">
        {/* maplibre-gl.css memberi .maplibregl-map { position: relative } (tanpa cascade layer, jadi menang atas utility
            Tailwind); karena itu container diberi h-full di dalam wrapper absolut, bukan "absolute inset-0" langsung. */}
        <div className="absolute inset-0">
          <div ref={containerRef} className="h-full w-full" aria-label={`Peta pergerakan ${front}`} />
        </div>
        {(isPending || !ready) && <Skeleton className="absolute inset-0 !rounded-none" />}
        <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/10 bg-[#060a14]/80 px-3 py-1 font-mono text-[10.5px] tracking-[0.18em] text-dark-primary backdrop-blur-md">
          <span className="pulse-dot" aria-hidden="true" /> TRACKING · {front.toUpperCase()}
        </div>
        <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_80px_rgba(2,4,10,0.85)]" aria-hidden="true" />
      </div>

      <p className="text-body-sm text-dark-on-surface-variant">Angka pada label = urutan gerak; panah = arah. Garis putus di ujung jalur meneruskan arah dua titik terakhir (perkiraan sederhana, bukan prediksi intelijen).</p>

      {fenceHits.length > 0 && (
        <section aria-live="polite" aria-label="Peringatan geofence" className="surface flex flex-col gap-gutter-xs p-gutter-md">
          {fenceHits.map(({ f, hits }, i) => (
            <div key={f.id} className={cn("flex items-center gap-gutter-sm text-body-sm", hits.length ? "text-red-300" : "text-emerald-300/80")}>
              <Icon name={hits.length ? "warning" : "radar"} className="text-[18px]" />
              Zona {i + 1} ({f.radiusKm} km @ {fmtCoord(f.center.lat)}, {fmtCoord(f.center.lng)}): {hits.length ? `${hits.length} waypoint di dalam zona` : "aman"}
            </div>
          ))}
        </section>
      )}

      <details className="surface group p-gutter-lg" open>
        <summary className="flex cursor-pointer list-none items-center justify-between font-display text-[15px] font-semibold text-dark-on-surface">
          <span className="flex items-center gap-gutter-sm"><Icon name="pin_drop" className="text-[20px] text-dark-primary" />Daftar Waypoint ({visible.length})</span>
          <Icon name="expand_more" className="text-dark-on-surface-variant transition-transform group-open:rotate-180" />
        </summary>
        <div className="-mx-gutter-lg mt-gutter-md max-h-72 overflow-auto">
          <table className="data-table" style={{ minWidth: 720 }}>
            <thead><tr>{[`Waktu (${zone})`, "Koordinat", "Orang", "Sumber", "Deskripsi", ""].map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
            <tbody>
              {visible.map((w) => (
                <tr key={w.id}>
                  <td className="whitespace-nowrap font-mono !text-[11.5px] tabular-nums">{dtf.format(new Date(w.timestamp))}</td>
                  <td className="whitespace-nowrap font-mono !text-[11.5px] tabular-nums">{fmtCoord(w.latitude)}, {fmtCoord(w.longitude)}</td>
                  <td><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: (w.entityId && colorOf.get(w.entityId)) || FRONT_COLOR[front] }} aria-hidden="true" />{w.entityLabel ?? "—"}</span></td>
                  <td className="!text-dark-on-surface-variant">{SOURCE_META[w.source].label}</td>
                  <td >{w.description ?? ""}</td>
                  <td className="text-right">
                    {canWrite && <button type="button" aria-label="Hapus waypoint" onClick={() => window.confirm("Hapus waypoint ini?") && del.mutate(w.id)} className="rounded-md p-1 text-dark-on-surface-variant transition-colors hover:bg-red-500/10 hover:text-red-200"><Icon name="delete" className="text-[18px]" /></button>}
                  </td>
                </tr>
              ))}
              {visible.length === 0 && <tr><td colSpan={6}><EmptyState icon="location_off" title="Belum ada waypoint" description="Tidak ada waypoint pada filter sumber ini." /></td></tr>}
            </tbody>
          </table>
        </div>
      </details>

      <Modal open={pending !== null} onClose={() => { setPending(null); changeMode("view"); }} title="Tambah Waypoint">
        {pending && focusPerson && (
          <WaypointForm
            front={front}
            clearance={clearance}
            person={{ id: focusPerson.nodeId, label: focusPerson.label, color: focusPerson.color }}
            position={pending}
            onDone={() => { setPending(null); changeMode("view"); }}
          />
        )}
      </Modal>
      <Modal open={dialog === "pick"} title="Pilih Orang dari Profiling" onClose={() => setDialog(null)}>
        {dialog === "pick" && <PickFromProfiling candidates={allPersons.filter((p) => !trackedIds.has(p.nodeId))} onDone={(ids) => { if (ids.length) { track(ids); setFocus(ids[0]); } setDialog(null); }} />}
      </Modal>
      <Modal open={dialog === "new"} title="Tambah Orang Baru" wide onClose={() => setDialog(null)}>
        {dialog === "new" && (
          <QuickPersonForm
            front={front}
            clearance={clearance}
            existing={allPersons}
            onTrackExisting={(id) => { track([id]); setFocus(id); setDialog(null); }}
            onCreated={(id) => { track([id]); setFocus(id); setDialog(null); }}
            onCancel={() => setDialog(null)}
          />
        )}
      </Modal>
    </div>
    </div>
  );
}

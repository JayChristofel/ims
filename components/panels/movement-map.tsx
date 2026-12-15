"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { GeoJSONSource, Map as MlMap } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { WaypointForm } from "@/components/forms/waypoint-form";
import { btnSecondary } from "@/components/forms/fields";
import { Modal } from "@/components/shared/modal";
import { Skeleton } from "@/components/shared/skeleton";
import { apiDelete } from "@/lib/client-api";
import { SOURCE_META, type Classification, type Front, type WaypointDto } from "@/lib/domain";
import { circleRing, fmtCoord, haversineKm } from "@/lib/geo";
import { useNetwork, useWaypoints } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

type Mode = "view" | "add" | "route" | "geofence";
type Base = "satellite" | "street" | "hybrid";
interface Geofence { id: number; center: { lat: number; lng: number }; radiusKm: number }

const FRONT_COLOR: Record<Front, string> = { politik: "#8b5cf6", bersenjata: "#ef4444", clandestine: "#f59e0b" };
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const dtf = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" });

const toolBtn =
  "inline-flex h-9 items-center gap-gutter-xs rounded border border-dark-outline-variant bg-dark-surface-container-high px-gutter-md font-label text-label-lg text-dark-on-surface transition-colors duration-150 hover:bg-dark-surface-container-highest disabled:opacity-50";

const emptyFc = (): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features: [] });

export function MovementMap({ front, clearance, canWrite }: { front: Front; clearance: Classification; canWrite: boolean }) {
  const qc = useQueryClient();
  const { data: waypoints, isPending, isError, refetch } = useWaypoints(front);
  const { data: graph } = useNetwork(front);
  const sources = useUiStore((s) => s.sources);

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>("view");
  const [base, setBase] = useState<Base>("satellite");
  const [heat, setHeat] = useState(false);
  const [pending, setPending] = useState<{ lat: number; lng: number } | null>(null);
  const [draft, setDraft] = useState<[number, number][]>([]);
  const [routes, setRoutes] = useState<[number, number][][]>([]);
  const [fences, setFences] = useState<Geofence[]>([]);
  const [radius, setRadius] = useState(5);
  const [frac, setFrac] = useState(1000); // 0..1000 posisi slider
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => (waypoints ?? []).filter((w) => sources.includes(w.source)), [waypoints, sources]);
  const [tMin, tMax] = useMemo(() => {
    if (filtered.length === 0) return [0, 0];
    const ts = filtered.map((w) => Date.parse(w.timestamp));
    return [Math.min(...ts), Math.max(...ts)];
  }, [filtered]);
  const now = tMin + ((tMax - tMin) * frac) / 1000;
  const visible = useMemo(() => filtered.filter((w) => Date.parse(w.timestamp) <= now), [filtered, now]);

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
    mutationFn: (id: string) => apiDelete(`/api/movement/waypoints/${id}`),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ["waypoints", front] }), qc.invalidateQueries({ queryKey: ["intel"] })]),
    onError: (e: Error) => setError(e.message),
  });

  // Inisialisasi peta (client-only).
  useEffect(() => {
    let cancelled = false;
    let created: MlMap | undefined;
    (async () => {
      const ml = await import("maplibre-gl");
      if (cancelled || !containerRef.current) return;
      const map = new ml.Map({
        container: containerRef.current,
        center: [118, -2],
        zoom: 4,
        attributionControl: { compact: true },
        style: {
          version: 8,
          sources: {
            sat: { type: "raster", tiles: [`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`], tileSize: 256, maxzoom: 19, attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
            osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, maxzoom: 19, attribution: "© OpenStreetMap contributors" },
            labels: { type: "raster", tiles: [`${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`], tileSize: 256, maxzoom: 19 },
          },
          layers: [
            { id: "sat", type: "raster", source: "sat" },
            { id: "osm", type: "raster", source: "osm", layout: { visibility: "none" } },
            { id: "labels", type: "raster", source: "labels", layout: { visibility: "none" } },
          ],
        },
      });
      created = map;
      map.addControl(new ml.NavigationControl({ visualizePitch: false }), "top-right");
      map.addControl(new ml.ScaleControl({ unit: "metric" }), "bottom-right");

      map.on("load", () => {
        for (const id of ["waypoints", "routes", "fences", "draft"]) map.addSource(id, { type: "geojson", data: emptyFc() });
        map.addLayer({ id: "heat", type: "heatmap", source: "waypoints", layout: { visibility: "none" }, paint: { "heatmap-radius": 28, "heatmap-intensity": 1.2, "heatmap-opacity": 0.8 } });
        map.addLayer({ id: "fence-fill", type: "fill", source: "fences", paint: { "fill-color": "#ef4444", "fill-opacity": 0.12 } });
        map.addLayer({ id: "fence-line", type: "line", source: "fences", paint: { "line-color": "#ef4444", "line-width": 2, "line-dasharray": [2, 2] } });
        map.addLayer({ id: "routes-line", type: "line", source: "routes", paint: { "line-color": "#8ed5ff", "line-width": 2.5, "line-dasharray": [3, 2] } });
        map.addLayer({ id: "draft-line", type: "line", source: "draft", paint: { "line-color": "#22c55e", "line-width": 2.5 } });
        map.addLayer({ id: "wp", type: "circle", source: "waypoints", paint: { "circle-radius": 7, "circle-color": ["get", "color"], "circle-stroke-width": ["case", ["get", "alert"], 3, 1.5], "circle-stroke-color": ["case", ["get", "alert"], "#ffffff", "#0a0e17"] } });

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
            root.style.cssText = "font:12px Inter,sans-serif;color:#0a0e17;max-width:240px";
            const line = (label: string, value: string) => {
              const d = document.createElement("div");
              const b = document.createElement("strong");
              b.textContent = `${label}: `;
              d.append(b, document.createTextNode(value));
              root.append(d);
            };
            line("Waktu", p.time);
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

  // Base layer.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const vis = (id: string, on: boolean) => map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
    vis("sat", base !== "street");
    vis("labels", base === "hybrid");
    vis("osm", base === "street");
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

    set("waypoints", {
      type: "FeatureCollection",
      features: visible.map((w: WaypointDto) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [w.longitude, w.latitude] },
        properties: {
          id: w.id,
          color: FRONT_COLOR[front],
          alert: alertIds.has(w.id),
          time: dtf.format(new Date(w.timestamp)),
          entity: w.entityLabel ?? "",
          source: SOURCE_META[w.source].label,
          coord: `${fmtCoord(w.latitude)}, ${fmtCoord(w.longitude)}`,
          desc: w.description ?? "",
          evidence: w.evidenceUrl ?? "",
        },
      })),
    });

    // Rute per entitas (urut waktu) + rute prediksi manual.
    const byEntity = new Map<string, WaypointDto[]>();
    for (const w of visible) if (w.entityId) byEntity.set(w.entityId, [...(byEntity.get(w.entityId) ?? []), w]);
    const lines: GeoJSON.Feature[] = [];
    for (const list of byEntity.values()) {
      if (list.length < 2) continue;
      lines.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: list.map((w) => [w.longitude, w.latitude]) } });
    }
    for (const r of routes) lines.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: r } });
    set("routes", { type: "FeatureCollection", features: lines });

    set("fences", { type: "FeatureCollection", features: fences.map((f) => ({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [circleRing(f.center, f.radiusKm)] } })) });
    set("draft", { type: "FeatureCollection", features: draft.length >= 2 ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: draft } }] : [] });
  }, [visible, routes, fences, draft, alertIds, front, ready]);

  // Fit ke data saat pertama kali dimuat.
  const fitted = useRef(false);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || fitted.current || filtered.length === 0) return;
    fitted.current = true;
    const lngs = filtered.map((w) => w.longitude);
    const lats = filtered.map((w) => w.latitude);
    map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 80, maxZoom: 12, duration: 0 });
  }, [filtered, ready]);

  // Animasi timeline.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setFrac((f) => {
        if (f >= 1000) {
          setPlaying(false);
          return 1000;
        }
        return Math.min(1000, f + 5);
      });
    }, 100);
    return () => clearInterval(id);
  }, [playing]);

  const modes: { m: Mode; label: string; icon: string; write: boolean }[] = [
    { m: "view", label: "Jelajah", icon: "pan_tool", write: false },
    { m: "add", label: "Tambah Waypoint", icon: "add_location_alt", write: true },
    { m: "route", label: "Gambar Rute", icon: "route", write: false },
    { m: "geofence", label: "Geofence", icon: "radar", write: false },
  ];

  if (isError)
    return (
      <div role="alert" className="flex max-w-xl flex-col gap-gutter-md rounded-md border border-dark-error-container bg-dark-surface-container p-gutter-xl">
        <p className="text-body-md text-dark-on-surface">Data pergerakan tidak dapat dimuat.</p>
        <button type="button" onClick={() => refetch()} className={btnSecondary}>Coba lagi</button>
      </div>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-gutter-md">
      <div role="toolbar" aria-label="Toolbar peta" className="flex flex-wrap items-center gap-gutter-sm">
        {modes.filter((x) => !x.write || canWrite).map((x) => (
          <button key={x.m} type="button" aria-pressed={mode === x.m} onClick={() => changeMode(x.m)} className={cn(toolBtn, mode === x.m && "border-dark-primary text-dark-primary")}>
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">{x.icon}</span>{x.label}
          </button>
        ))}
        <button type="button" aria-pressed={heat} onClick={() => setHeat((v) => !v)} className={cn(toolBtn, heat && "border-dark-primary text-dark-primary")}>
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">blur_on</span>Heatmap
        </button>
        <label className="flex items-center gap-gutter-sm">
          <span className="sr-only">Layer peta</span>
          <select value={base} onChange={(e) => setBase(e.target.value as Base)} className="h-9 rounded border border-dark-outline-variant bg-dark-surface-container-high px-gutter-md font-label text-label-lg text-dark-on-surface">
            <option value="satellite">Satellite</option>
            <option value="street">Street</option>
            <option value="hybrid">Hybrid</option>
          </select>
        </label>
        {mode === "geofence" && (
          <label className="flex items-center gap-gutter-sm font-mono text-mono-sm text-dark-on-surface-variant">
            Radius (km)
            <input type="number" min={0.1} max={500} step={0.5} value={radius} onChange={(e) => setRadius(Math.max(0.1, Number(e.target.value) || 1))} className="h-9 w-20 rounded border border-dark-outline-variant bg-dark-surface-container-low px-gutter-sm text-dark-on-surface" />
          </label>
        )}
        {mode === "route" && draft.length > 0 && (
          <button type="button" className={toolBtn} onClick={() => { if (draft.length >= 2) setRoutes((r) => [...r, draft]); setDraft([]); }}>Selesai ({draft.length} titik)</button>
        )}
        {(routes.length > 0 || fences.length > 0) && (
          <button type="button" className={toolBtn} onClick={() => { setRoutes([]); setFences([]); setDraft([]); }}>Bersihkan rute &amp; zona</button>
        )}
        <span aria-live="polite" className="ml-auto font-mono text-mono-sm tabular-nums text-dark-on-surface-variant">
          {visible.length}/{filtered.length} waypoint
        </span>
      </div>

      {mode === "route" && <p className="text-body-sm text-dark-on-surface-variant">Klik untuk menambah titik; klik dua kali atau “Selesai” untuk mengakhiri. Rute prediksi hanya tersimpan selama sesi ini.</p>}
      {mode === "geofence" && <p className="text-body-sm text-dark-on-surface-variant">Klik peta untuk menempatkan zona. Zona hanya berlaku selama sesi ini; peringatan muncul bila waypoint masuk zona.</p>}
      {error && <p role="alert" className="text-body-sm text-dark-error">{error}</p>}

      <div className="relative min-h-[500px] flex-1 overflow-hidden rounded-md border border-dark-outline-variant bg-dark-surface-container-lowest">
        <div ref={containerRef} className="absolute inset-0" aria-label={`Peta pergerakan ${front}`} />
        {(isPending || !ready) && <Skeleton className="absolute inset-0" />}
      </div>

      <section aria-label="Timeline" className="flex items-center gap-gutter-md rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-md">
        <button type="button" onClick={() => { if (frac >= 1000) setFrac(0); setPlaying((p) => !p); }} disabled={filtered.length < 2} aria-label={playing ? "Jeda animasi" : "Putar animasi"} className={cn(toolBtn, "w-10 justify-center px-0")}>
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">{playing ? "pause" : "play_arrow"}</span>
        </button>
        <input type="range" min={0} max={1000} value={frac} disabled={filtered.length < 2} onChange={(e) => { setPlaying(false); setFrac(Number(e.target.value)); }} aria-label="Timeline pergerakan" className="flex-1 accent-[#8ed5ff]" />
        <span className="w-44 text-right font-mono text-mono-sm tabular-nums text-dark-on-surface-variant">{filtered.length ? dtf.format(new Date(now)) : "—"}</span>
      </section>

      {fenceHits.length > 0 && (
        <section aria-live="polite" aria-label="Peringatan geofence" className="flex flex-col gap-gutter-xs rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-md">
          {fenceHits.map(({ f, hits }, i) => (
            <div key={f.id} className={cn("flex items-center gap-gutter-sm text-body-sm", hits.length ? "text-dark-error" : "text-dark-on-surface-variant")}>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">{hits.length ? "warning" : "radar"}</span>
              Zona {i + 1} ({f.radiusKm} km @ {fmtCoord(f.center.lat)}, {fmtCoord(f.center.lng)}): {hits.length ? `${hits.length} waypoint di dalam zona` : "aman"}
            </div>
          ))}
        </section>
      )}

      <details className="rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-md">
        <summary className="cursor-pointer font-label text-label-lg text-dark-on-surface">Daftar Waypoint ({visible.length})</summary>
        <div className="mt-gutter-sm max-h-64 overflow-auto">
          <table className="w-full border-collapse text-left text-body-sm">
            <thead><tr className="font-mono text-mono-sm text-dark-on-surface-variant">{["WAKTU (WIB)", "KOORDINAT", "ENTITAS", "SUMBER", "DESKRIPSI", ""].map((h, i) => <th key={i} scope="col" className="px-gutter-sm py-gutter-xs font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-dark-outline-variant">
              {visible.map((w) => (
                <tr key={w.id}>
                  <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">{dtf.format(new Date(w.timestamp))}</td>
                  <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">{fmtCoord(w.latitude)}, {fmtCoord(w.longitude)}</td>
                  <td className="px-gutter-sm py-gutter-xs text-dark-on-surface-variant">{w.entityLabel ?? "—"}</td>
                  <td className="px-gutter-sm py-gutter-xs text-dark-on-surface-variant">{SOURCE_META[w.source].label}</td>
                  <td className="px-gutter-sm py-gutter-xs text-dark-on-surface">{w.description ?? ""}</td>
                  <td className="px-gutter-sm py-gutter-xs text-right">
                    {canWrite && <button type="button" aria-label="Hapus waypoint" onClick={() => window.confirm("Hapus waypoint ini?") && del.mutate(w.id)} className="text-dark-on-surface-variant hover:text-dark-error"><span className="material-symbols-outlined text-title-md" aria-hidden="true">delete</span></button>}
                  </td>
                </tr>
              ))}
              {visible.length === 0 && <tr><td colSpan={6} className="px-gutter-sm py-gutter-md text-center text-dark-on-surface-variant">Belum ada waypoint pada rentang waktu/filter ini.</td></tr>}
            </tbody>
          </table>
        </div>
      </details>

      <Modal open={pending !== null} onClose={() => { setPending(null); changeMode("view"); }} title="Tambah Waypoint">
        {pending && (
          <WaypointForm
            front={front}
            clearance={clearance}
            entities={(graph?.nodes ?? []).filter((n) => n.nodeType === "person" || n.nodeType === "asset" || n.nodeType === "organization")}
            position={pending}
            onDone={() => { setPending(null); changeMode("view"); }}
          />
        )}
      </Modal>
    </div>
  );
}

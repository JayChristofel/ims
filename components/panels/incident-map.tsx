"use client";

/**
 * Peta sebaran Aksi Gangguan Keamanan (Panel 5, rev 1.2).
 * Titik diwarnai per metode dan diperbesar sesuai jumlah korban; mode heatmap dan agregat per kabupaten.
 * Tidak memakai layer teks (raster satelit tidak punya glyph), jadi jumlah dibaca lewat ukuran + popup + daftar.
 */
import { zoneLabel } from "@/lib/time";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MlMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { inputCls } from "@/components/forms/fields";
import { Skeleton } from "@/components/shared/skeleton";
import { METHOD_META, type SecurityIncidentDto } from "@/lib/domain";
import { basemapStyle, cityDot, keepOverlays, transformRequest, type Basemap } from "@/lib/map-styles";
import { byRegency, sumVictims, victimsOf } from "@/lib/metrics";
import { cn } from "@/lib/utils";

export type IncidentLayer = "points" | "heat" | "regency";

const dtf = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
const emptyFc = (): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features: [] });

function popupContent(rows: [string, string][], title: string) {
  const root = document.createElement("div");
  root.style.cssText = "font:12px Inter,sans-serif;color:#e2e8f0;max-width:250px;display:grid;gap:3px";
  const h = document.createElement("strong");
  h.style.cssText = "font-size:13px;color:#f8fafc";
  h.textContent = title;
  root.append(h);
  for (const [k, v] of rows) {
    const d = document.createElement("div");
    const b = document.createElement("span");
    b.style.color = "#94a3b8";
    b.textContent = `${k}: `;
    d.append(b, document.createTextNode(v));
    root.append(d);
  }
  return root;
}

export function IncidentMap({
  incidents,
  layer,
  selectedId,
  onSelect,
  picking,
  onPick,
  className,
}: {
  incidents: SecurityIncidentDto[];
  layer: IncidentLayer;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  picking: boolean;
  onPick: (ll: { lat: number; lng: number }) => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(false);
  const [base, setBase] = useState<Basemap>("dark");
  const appliedBase = useRef<Basemap>(base);
  const [styleTick, setStyleTick] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Callback terbaru untuk handler MapLibre yang dipasang sekali.
  const handlers = useRef({ onSelect, onPick, picking });
  useEffect(() => {
    handlers.current = { onSelect, onPick, picking };
  }, [onSelect, onPick, picking]);
  const dataRef = useRef(incidents);
  useEffect(() => {
    dataRef.current = incidents;
  }, [incidents]);

  useEffect(() => {
    let cancelled = false;
    let created: MlMap | undefined;
    (async () => {
      const ml = await import("maplibre-gl");
      if (cancelled || !containerRef.current) return;
      ml.setWorkerUrl(`${window.location.origin}/maplibre/maplibre-gl-worker.mjs`);
      let initial = appliedBase.current;
      const style = await basemapStyle(initial).catch(() => {
        initial = "satellite";
        setError("Gaya peta gagal dimuat; menampilkan citra satelit.");
        return basemapStyle("satellite");
      });
      if (cancelled || !containerRef.current) return;
      appliedBase.current = initial;
      const map = new ml.Map({ container: containerRef.current, center: [138.2, -4.2], zoom: 6, attributionControl: { compact: true }, style, transformRequest });
      created = map;
      map.addControl(new ml.NavigationControl({ visualizePitch: false }), "top-right");
      map.addControl(new ml.ScaleControl({ unit: "metric" }), "bottom-right");
      map.setMissingStyleImageResolver((id) => {
        if (id === "circle-11" && !map.hasImage(id)) map.addImage(id, cityDot(), { pixelRatio: 2 });
      });

      // Overlay dipasang begitu gaya selesai diproses ("style.load"), tidak menunggu "load" yang baru terpicu
      // setelah seluruh tile awal ter-render — basemap vektor bisa lambat, tetapi data kejadian harus segera tampil.
      // Sekali saja: saat basemap diganti, overlay dibawa oleh keepOverlays.
      map.once("style.load", () => {
        map.addSource("incidents", { type: "geojson", data: emptyFc() });
        map.addSource("regencies", { type: "geojson", data: emptyFc() });
        map.addLayer({
          id: "inc-heat", type: "heatmap", source: "incidents", layout: { visibility: "none" },
          paint: {
            "heatmap-weight": ["+", 0.4, ["*", 0.25, ["get", "victims"]]],
            "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 4, 18, 9, 40],
            "heatmap-intensity": 1.1,
            "heatmap-opacity": 0.85,
            "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(0,0,0,0)", 0.2, "#7c2d12", 0.45, "#ea580c", 0.7, "#f59e0b", 1, "#fef08a"],
          },
        });
        map.addLayer({ id: "inc-glow", type: "circle", source: "incidents", paint: { "circle-radius": ["+", 12, ["*", 3, ["get", "victims"]]], "circle-color": ["get", "color"], "circle-opacity": 0.18, "circle-blur": 1 } });
        map.addLayer({
          id: "inc", type: "circle", source: "incidents",
          paint: {
            "circle-radius": ["+", 4.5, ["*", 1.6, ["sqrt", ["get", "victims"]]]],
            "circle-color": ["get", "color"],
            "circle-stroke-width": ["case", ["get", "selected"], 3, 1.2],
            "circle-stroke-color": ["case", ["get", "selected"], "#ffffff", "#04060c"],
          },
        });
        map.addLayer({ id: "reg-glow", type: "circle", source: "regencies", layout: { visibility: "none" }, paint: { "circle-radius": ["+", 18, ["*", 2.2, ["sqrt", ["get", "count"]]]], "circle-color": ["get", "color"], "circle-opacity": 0.2, "circle-blur": 0.9 } });
        map.addLayer({
          id: "reg", type: "circle", source: "regencies", layout: { visibility: "none" },
          paint: { "circle-radius": ["+", 8, ["*", 2.6, ["sqrt", ["get", "count"]]]], "circle-color": ["get", "color"], "circle-opacity": 0.8, "circle-stroke-width": 1.5, "circle-stroke-color": "#fecaca" },
        });

        for (const id of ["inc", "reg"]) {
          map.on("mouseenter", id, () => { if (!handlers.current.picking) map.getCanvas().style.cursor = "pointer"; });
          map.on("mouseleave", id, () => { map.getCanvas().style.cursor = handlers.current.picking ? "crosshair" : ""; });
        }
        map.on("click", (e) => {
          if (handlers.current.picking) return handlers.current.onPick({ lat: e.lngLat.lat, lng: e.lngLat.lng });
          const reg = map.getLayoutProperty("reg", "visibility") === "visible" ? map.queryRenderedFeatures(e.point, { layers: ["reg"] })[0] : undefined;
          if (reg) {
            const p = reg.properties as { regency: string; count: number; victims: number };
            new ml.Popup({ maxWidth: "260px" }).setLngLat(e.lngLat).setDOMContent(popupContent([["Jumlah aksi", String(p.count)], ["Total korban", String(p.victims)]], `Kab. ${p.regency}`)).addTo(map);
            return;
          }
          const f = map.queryRenderedFeatures(e.point, { layers: ["inc"] })[0];
          const id = (f?.properties as { id?: string } | undefined)?.id ?? null;
          handlers.current.onSelect(id);
          const it = id ? dataRef.current.find((x) => x.id === id) : undefined;
          if (it) {
            new ml.Popup({ maxWidth: "260px" })
              .setLngLat([it.longitude, it.latitude])
              .setDOMContent(
                popupContent(
                  [
                    ["Waktu", `${dtf.format(new Date(it.occurredAt))} ${zoneLabel(new Date(it.occurredAt))}`],
                    ["Tempat", `${it.locationName}, Kab. ${it.regency}`],
                    ["Pelaku", it.perpetrator],
                    ["Korban", `Pendatang ${it.victimsMigrant} · OAP ${it.victimsOap} · Aparat ${it.victimsSecurity}`],
                  ],
                  METHOD_META[it.method].label,
                ),
              )
              .addTo(map);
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

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || appliedBase.current === base) return;
    let cancelled = false;
    basemapStyle(base)
      .then((style) => {
        if (cancelled) return;
        map.setStyle(style, { transformStyle: keepOverlays });
        appliedBase.current = base;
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
    map.getCanvas().style.cursor = picking ? "crosshair" : "";
  }, [picking, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !map.getLayer("inc")) return;
    const vis = (on: boolean) => (on ? "visible" : "none");
    map.setLayoutProperty("inc-heat", "visibility", vis(layer === "heat"));
    for (const id of ["inc", "inc-glow"]) map.setLayoutProperty(id, "visibility", vis(layer === "points"));
    for (const id of ["reg", "reg-glow"]) map.setLayoutProperty(id, "visibility", vis(layer === "regency"));
  }, [layer, ready, styleTick]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource("incidents") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: incidents.map((i) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [i.longitude, i.latitude] },
        properties: { id: i.id, color: METHOD_META[i.method].hex, victims: sumVictims(victimsOf(i)), selected: i.id === selectedId },
      })),
    });
    const regs = byRegency(incidents);
    const top = regs[0]?.regency;
    (map.getSource("regencies") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: regs.map((r) => {
        const pts = incidents.filter((i) => i.regency === r.regency);
        const lng = pts.reduce((a, i) => a + i.longitude, 0) / pts.length;
        const lat = pts.reduce((a, i) => a + i.latitude, 0) / pts.length;
        return { type: "Feature", geometry: { type: "Point", coordinates: [lng, lat] }, properties: { ...r, color: r.regency === top ? "#ef4444" : "#f59e0b" } };
      }),
    });
  }, [incidents, selectedId, ready, styleTick]);

  // Fit ke sebaran data pertama kali.
  const fitted = useRef(false);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || fitted.current || incidents.length === 0) return;
    fitted.current = true;
    const lngs = incidents.map((i) => i.longitude), lats = incidents.map((i) => i.latitude);
    map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 60, maxZoom: 9, duration: 0 });
  }, [incidents, ready]);

  // Terbang ke kejadian terpilih (mis. dari tabel).
  useEffect(() => {
    const map = mapRef.current;
    const it = selectedId ? dataRef.current.find((x) => x.id === selectedId) : undefined;
    if (!map || !ready || !it) return;
    map.easeTo({ center: [it.longitude, it.latitude], zoom: Math.max(map.getZoom(), 8), duration: 600 });
  }, [selectedId, ready]);

  return (
    <div className={cn("surface hud relative overflow-hidden !rounded-2xl bg-[#03050b]", className)}>
      <div className="absolute inset-0">
        <div ref={containerRef} className="h-full w-full" aria-label="Peta sebaran aksi gangguan keamanan" />
      </div>
      {!ready && <Skeleton className="absolute inset-0 !rounded-none" />}
      <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-full border border-red-400/25 bg-[#060a14]/80 px-3 py-1 font-mono text-[10.5px] tracking-[0.18em] text-red-300 backdrop-blur-md">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" aria-hidden="true" /> {picking ? "KLIK PETA UNTUK MENANDAI LOKASI" : `${incidents.length} AKSI`}
      </div>
      <label className="absolute bottom-4 left-4">
        <span className="sr-only">Layer peta</span>
        <select value={base} onChange={(e) => setBase(e.target.value as Basemap)} className={cn(inputCls, "h-8 w-auto bg-[#060a14]/90 py-0 text-body-sm backdrop-blur-md")}>
          <option value="dark">Taktis Gelap</option>
          <option value="satellite">Satellite</option>
          <option value="hybrid">Hybrid</option>
          <option value="street">Street</option>
        </select>
      </label>
      {error && <p role="alert" className="absolute bottom-14 left-4 rounded-md bg-red-950/80 px-2 py-1 text-body-sm text-red-200">{error}</p>}
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_70px_rgba(2,4,10,0.8)]" aria-hidden="true" />
    </div>
  );
}

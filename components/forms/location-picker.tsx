"use client";

/** Peta kecil untuk memilih koordinat dengan klik (sama seperti menambah waypoint di Mapping Pergerakan). */
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MlMap, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { basemapStyle, transformRequest } from "@/lib/map-styles";

export function LocationPicker({ position, onPick }: { position: { lat: number; lng: number } | null; onPick: (p: { lat: number; lng: number }) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<{ map: MlMap; marker: Marker; placed: boolean } | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // Klik peta selalu memanggil callback terbaru tanpa membuat ulang peta.
  const pickRef = useRef(onPick);
  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    let cancelled = false;
    let created: MlMap | undefined;
    (async () => {
      const ml = await import("maplibre-gl");
      const style = await basemapStyle("satellite");
      if (cancelled || !containerRef.current) return;
      ml.setWorkerUrl(`${window.location.origin}/maplibre/maplibre-gl-worker.mjs`);
      const map = new ml.Map({ container: containerRef.current, style, center: [118, -2], zoom: 3.5, attributionControl: { compact: true }, transformRequest });
      created = map;
      map.addControl(new ml.NavigationControl({ visualizePitch: false }), "top-right");
      map.getCanvas().style.cursor = "crosshair";
      map.on("click", (e) => {
        // Titik dipilih lewat klik: jangan lompatkan tampilan.
        if (mapRef.current) mapRef.current.placed = true;
        pickRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      });
      mapRef.current = { map, marker: new ml.Marker({ color: "#22d3ee" }), placed: false };
      setReady(true);
    })().catch(() => setFailed(true));
    return () => {
      cancelled = true;
      created?.remove();
      mapRef.current = null;
    };
  }, []);

  const lat = position?.lat, lng = position?.lng;
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready) return;
    if (lat === undefined || lng === undefined || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      m.marker.remove();
      return;
    }
    m.marker.setLngLat([lng, lat]).addTo(m.map);
    // Hanya saat pertama kali: dekatkan ke titik yang sudah tersimpan.
    if (!m.placed) m.map.jumpTo({ center: [lng, lat], zoom: 9 });
    m.placed = true;
  }, [lat, lng, ready]);

  if (failed) return <p role="alert" className="text-body-sm text-red-300">Peta gagal dimuat; isi koordinat secara manual.</p>;
  return (
    <div className="relative h-56 overflow-hidden rounded-xl border border-white/10 bg-[#03050b]">
      <div className="absolute inset-0">
        <div ref={containerRef} className="h-full w-full" aria-label="Peta pemilih lokasi" />
      </div>
    </div>
  );
}

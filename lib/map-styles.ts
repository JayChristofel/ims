import type { LayerSpecification, StyleSpecification } from "maplibre-gl";

/**
 * Basemap Mapping Pergerakan. Semua tanpa API key:
 * - dark   : gaya vektor OpenFreeMap "dark" yang diwarnai ulang ke palet taktis LENSA (navy + cyan).
 * - street : gaya vektor OpenFreeMap "liberty".
 * - satellite / hybrid : raster Esri World Imagery (+ label batas & tempat untuk hybrid).
 * CARTO kini mewajibkan API key dan server tile OSM memblokir aplikasi, jadi keduanya tidak dipakai.
 */
export type Basemap = "dark" | "satellite" | "street" | "hybrid";

export const OPENFREEMAP = "https://tiles.openfreemap.org";
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";

/** Alamat penyedia → jalur penerus di origin aplikasi (app/map-tiles). Semua permintaan peta lewat sini. */
export function proxyUrl(url: string): string {
  const origin = window.location.origin;
  return url.replace(OPENFREEMAP, `${origin}/map-tiles/ofm`).replace(ESRI, `${origin}/map-tiles/esri`);
}
/** Opsi `transformRequest` MapLibre: gaya, TileJSON, tile, sprite, dan glyph. */
export const transformRequest = (url: string) => ({ url: proxyUrl(url) });

/** Id sumber & layer overlay milik aplikasi; dipertahankan saat basemap diganti. */
export const OVERLAY_SOURCES = ["waypoints", "routes", "fences", "draft", "last-pos", "incidents", "regencies"] as const;

type Paint = Record<string, unknown>;
type Layout = Record<string, unknown>;

const TEXT_HALO = "#04060c";

/** Penimpaan warna per id layer gaya "dark" OpenFreeMap. */
const TACTICAL: Record<string, { paint?: Paint; layout?: Layout }> = {
  background: { paint: { "background-color": "#0a1322" } },
  water: { paint: { "fill-color": "#030812" } },
  landcover_ice_shelf: { paint: { "fill-color": "#0c1628" } },
  landcover_glacier: { paint: { "fill-color": "#0c1628" } },
  landuse_residential: { paint: { "fill-color": "#0e1a2c" } },
  landcover_wood: { paint: { "fill-color": "#0c1a26" } },
  landuse_park: { paint: { "fill-color": "#0c1a26" } },
  waterway: { paint: { "line-color": "#0a2236" } },
  water_name: { paint: { "text-color": "#2f6a86", "text-halo-color": "#030812" } },
  building: { paint: { "fill-color": "#111f33", "fill-outline-color": "#1a2d47" } },
  "aeroway-taxiway": { paint: { "line-color": "#16263b" } },
  "aeroway-runway-casing": { paint: { "line-color": "rgba(103,232,249,0.18)" } },
  "aeroway-area": { paint: { "fill-color": "#0f1c2e" } },
  "aeroway-runway": { paint: { "line-color": "#1b2d45" } },
  road_area_pier: { paint: { "fill-color": "#0a1322" } },
  road_pier: { paint: { "line-color": "#0a1322" } },
  highway_path: { paint: { "line-color": "#15243a" } },
  highway_minor: { paint: { "line-color": "#16273d" } },
  highway_major_casing: { paint: { "line-color": "rgba(34,211,238,0.10)" } },
  highway_major_inner: { paint: { "line-color": "#1b3048" } },
  highway_major_subtle: { paint: { "line-color": "#1c3550" } },
  highway_motorway_casing: { paint: { "line-color": "rgba(34,211,238,0.28)" } },
  highway_motorway_inner: { paint: { "line-color": "#1d5a70" } },
  highway_motorway_subtle: { paint: { "line-color": "#1a4a5e" } },
  railway_transit: { paint: { "line-color": "#1c2a40" } },
  railway_transit_dashline: { paint: { "line-color": "#0a1322" } },
  railway_minor: { paint: { "line-color": "#1c2a40" } },
  railway_minor_dashline: { paint: { "line-color": "#0a1322" } },
  railway: { paint: { "line-color": "#1c2a40" } },
  railway_dashline: { paint: { "line-color": "#0a1322" } },
  highway_name_other: { paint: { "text-color": "#5f7590", "text-halo-color": TEXT_HALO } },
  highway_name_motorway: { paint: { "text-color": "#7fb3c6" } },
  boundary_state: { paint: { "line-color": "rgba(103,232,249,0.22)" } },
  "boundary_country_z0-4": { paint: { "line-color": "rgba(103,232,249,0.45)" } },
  "boundary_country_z5-": { paint: { "line-color": "rgba(103,232,249,0.45)" } },
  place_other: { paint: { "text-color": "#56697f", "text-halo-color": TEXT_HALO } },
  place_suburb: { paint: { "text-color": "#64788f", "text-halo-color": TEXT_HALO } },
  place_village: { paint: { "text-color": "#71859c", "text-halo-color": TEXT_HALO } },
  place_town: { paint: { "text-color": "#9fb1c6", "text-halo-color": TEXT_HALO, "text-halo-width": 1.2 } },
  place_city: { paint: { "text-color": "#d6e2ef", "text-halo-color": TEXT_HALO, "text-halo-width": 1.4 } },
  place_city_large: { paint: { "text-color": "#e6f0fa", "text-halo-color": TEXT_HALO, "text-halo-width": 1.6 } },
  place_state: { paint: { "text-color": "#4f93a8", "text-halo-color": TEXT_HALO } },
  place_country_other: { paint: { "text-color": "#67c3d8", "text-halo-color": TEXT_HALO } },
  place_country_minor: { paint: { "text-color": "#67c3d8", "text-halo-color": TEXT_HALO } },
  place_country_major: { paint: { "text-color": "#7dd8ea", "text-halo-color": TEXT_HALO } },
};

/** Garis pantai bercahaya tipis: tepi poligon air dengan warna cyan. */
const coastline = (source: string): LayerSpecification[] => [
  { id: "lensa-coast-glow", type: "line", source, "source-layer": "water", paint: { "line-color": "#22d3ee", "line-opacity": 0.12, "line-width": 4, "line-blur": 3 } },
  { id: "lensa-coast", type: "line", source, "source-layer": "water", paint: { "line-color": "#67e8f9", "line-opacity": 0.4, "line-width": 0.7 } },
];

function tacticalize(style: StyleSpecification): StyleSpecification {
  const s: StyleSpecification = structuredClone(style);
  const vectorSource = Object.keys(s.sources).find((k) => s.sources[k]?.type === "vector") ?? "openmaptiles";
  const layers: LayerSpecification[] = [];
  for (const layer of s.layers) {
    const o = TACTICAL[layer.id];
    const merged = o
      ? ({
          ...layer,
          ...(o.paint ? { paint: { ...("paint" in layer ? layer.paint : {}), ...o.paint } } : {}),
          ...(o.layout ? { layout: { ...("layout" in layer ? layer.layout : {}), ...o.layout } } : {}),
        } as LayerSpecification)
      : layer;
    layers.push(merged);
    // Garis pantai tepat di atas fill air agar tidak tertutup daratan/bangunan.
    if (layer.id === "water") layers.push(...coastline(vectorSource));
  }
  s.layers = layers;
  return s;
}

const cache = new Map<string, Promise<StyleSpecification>>();
function fetchStyle(name: string): Promise<StyleSpecification> {
  let p = cache.get(name);
  if (!p) {
    p = fetch(proxyUrl(`${OPENFREEMAP}/styles/${name}`)).then((r) => {
      if (!r.ok) throw new Error(`Gaya peta ${name} gagal dimuat (${r.status})`);
      return r.json() as Promise<StyleSpecification>;
    });
    // Jangan simpan kegagalan di cache: percobaan berikutnya boleh mengulang.
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
}

const raster = (withLabels: boolean): StyleSpecification => ({
  version: 8,
  sources: {
    sat: { type: "raster", tiles: [`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`], tileSize: 256, maxzoom: 19, attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
    ...(withLabels ? { labels: { type: "raster" as const, tiles: [`${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`], tileSize: 256, maxzoom: 19 } } : {}),
  },
  layers: [
    { id: "sat", type: "raster", source: "sat" },
    ...(withLabels ? [{ id: "labels", type: "raster" as const, source: "labels" }] : []),
  ],
});

export async function basemapStyle(base: Basemap): Promise<StyleSpecification> {
  if (base === "satellite") return raster(false);
  if (base === "hybrid") return raster(true);
  if (base === "street") return fetchStyle("liberty");
  return tacticalize(await fetchStyle("dark"));
}

/**
 * Untuk map.setStyle(..., { transformStyle }): bawa serta sumber & layer overlay aplikasi (beserta datanya)
 * dari gaya lama ke gaya basemap baru, di atas semua layer basemap.
 */
export function keepOverlays(prev: StyleSpecification | undefined, next: StyleSpecification): StyleSpecification {
  if (!prev) return next;
  const keep = new Set<string>(OVERLAY_SOURCES);
  const sources = { ...next.sources };
  for (const [id, src] of Object.entries(prev.sources)) if (keep.has(id)) sources[id] = src;
  const overlays = prev.layers.filter((l) => "source" in l && typeof l.source === "string" && keep.has(l.source));
  return { ...next, sources, layers: [...next.layers, ...overlays] };
}

/** Titik penanda kota 11 px (@2x): inti cyan dengan tepi gelap, sebagai RGBA mentah untuk map.addImage. */
export function cityDot(): { width: number; height: number; data: Uint8Array } {
  const size = 22, c = size / 2, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c), i = (y * size + x) * 4;
      if (d > c) continue;
      const core = d <= c - 3.5;
      data.set(core ? [103, 232, 249, 255] : [4, 6, 12, 230], i);
    }
  return { width: size, height: size, data };
}


/** Mata panah 14 px (@2x) menghadap ke kanan (arah garis pada symbol-placement line), sebagai RGBA mentah. */
export function arrowIcon(): { width: number; height: number; data: Uint8Array } {
  const size = 28, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const half = ((size - 3 - (x + 0.5)) / (size - 6)) * (size / 2 - 3);
      const d = Math.abs(y + 0.5 - size / 2) - half;
      if (x + 0.5 < 3 || d > 2) continue;
      data.set(d <= 0 ? [255, 255, 255, 255] : [4, 6, 12, 230], (y * size + x) * 4);
    }
  return { width: size, height: size, data };
}

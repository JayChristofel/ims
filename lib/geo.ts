const R = 6371; // km

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Poligon lingkaran geodesik (aproksimasi) sebagai ring GeoJSON [lng, lat]. */
export function circleRing(center: { lat: number; lng: number }, radiusKm: number, steps = 64): [number, number][] {
  const ring: [number, number][] = [];
  const lat = (center.lat * Math.PI) / 180;
  for (let i = 0; i <= steps; i++) {
    const brg = (i / steps) * 2 * Math.PI;
    const dLat = (radiusKm / R) * Math.cos(brg);
    const dLng = ((radiusKm / R) * Math.sin(brg)) / Math.cos(lat);
    ring.push([center.lng + (dLng * 180) / Math.PI, center.lat + (dLat * 180) / Math.PI]);
  }
  return ring;
}

type LatLng = { lat: number; lng: number };

/** Arah awal dari a ke b dalam derajat (0 = utara, searah jarum jam). */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLng = rad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const COMPASS = ["utara", "timur laut", "timur", "tenggara", "selatan", "barat daya", "barat", "barat laut"] as const;
export const compassName = (deg: number) => COMPASS[Math.round(deg / 45) % 8];

/**
 * Perkiraan arah gerak berikutnya: meneruskan arah dua titik terakhir sejauh rata-rata (maks.) 3 segmen terakhir.
 * Ekstrapolasi geometris sederhana, bukan prediksi intelijen. `path` harus urut waktu.
 */
export function projectNext(path: LatLng[]): { to: LatLng; bearing: number; distanceKm: number } | null {
  const legs = path.slice(1).map((b, i) => ({ a: path[i], b, km: haversineKm(path[i], b) })).filter((l) => l.km > 0.05);
  if (legs.length === 0) return null;
  const last = legs[legs.length - 1];
  const recent = legs.slice(-3);
  const distanceKm = recent.reduce((s, l) => s + l.km, 0) / recent.length;
  const bearing = bearingDeg(last.a, last.b);
  const brg = (bearing * Math.PI) / 180;
  const from = path[path.length - 1];
  const lat = from.lat + ((distanceKm / R) * Math.cos(brg) * 180) / Math.PI;
  const lng = from.lng + ((distanceKm / R) * Math.sin(brg) * 180) / Math.PI / Math.cos((from.lat * Math.PI) / 180);
  return { to: { lat, lng }, bearing, distanceKm };
}

export const fmtCoord = (n: number) => n.toFixed(5);

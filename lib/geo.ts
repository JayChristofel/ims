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

export const fmtCoord = (n: number) => n.toFixed(5);

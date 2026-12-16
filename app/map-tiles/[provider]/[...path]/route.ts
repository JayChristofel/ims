/**
 * Penerus tile peta. Browser hanya berbicara ke origin aplikasi:
 * - Di jaringan ber-DNS64/VPN, host tile bisa ter-resolve ke alamat privat (fd00::/8) sehingga Chrome memblokirnya
 *   dari situs publik (Local Network Access). Lewat origin sendiri masalah itu tidak muncul.
 * - Penyedia peta tidak menerima IP, cookie, atau referrer pengguna: tidak ada header klien yang diteruskan.
 */
const UPSTREAM: Record<string, string> = {
  ofm: "https://tiles.openfreemap.org",
  esri: "https://server.arcgisonline.com/ArcGIS/rest/services",
};

export async function GET(_req: Request, { params }: { params: Promise<{ provider: string; path: string[] }> }) {
  const { provider, path } = await params;
  const base = Object.hasOwn(UPSTREAM, provider) ? UPSTREAM[provider] : undefined;
  if (!base || path.some((s) => s === "." || s === "..")) return new Response(null, { status: 404 });

  const res = await fetch(`${base}/${path.map(encodeURIComponent).join("/")}`, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
  if (!res) return new Response(null, { status: 502 });

  const headers = new Headers({ "Cache-Control": res.ok ? "public, max-age=86400, s-maxage=604800" : "no-store" });
  const type = res.headers.get("content-type");
  if (type) headers.set("Content-Type", type);
  return new Response(res.status === 204 ? null : res.body, { status: res.status, headers });
}

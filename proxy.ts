import { NextResponse, type NextRequest } from "next/server";
import { refreshSession } from "@/lib/supabase/proxy";
import { rateLimit } from "@/lib/rate-limit";
import { isUiPreview } from "@/lib/preview";

const USER_API_LIMIT = 100; // req/menit per user
const AUTH_LIMIT = 10; // req/menit per IP untuk endpoint auth

function clientIp(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

function tooMany(retryAfterSec: number, wantsJson: boolean): NextResponse {
  const headers = { "Retry-After": String(retryAfterSec) };
  return wantsJson
    ? NextResponse.json({ error: "Terlalu banyak permintaan." }, { status: 429, headers })
    : new NextResponse("Terlalu banyak permintaan. Coba lagi sebentar.", { status: 429, headers });
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const isLogin = pathname === "/login";

  if (pathname === "/api/health") return NextResponse.next();
  // Pratinjau UI (dev saja): lewati gerbang auth; /login tetap bisa dilihat.
  if (isUiPreview()) {
    // Halaman login tidak relevan tanpa backend → ke dashboard (tambahkan ?lihat=1 untuk melihat tampilannya).
    if (isLogin && request.method === "GET" && !request.nextUrl.searchParams.has("lihat")) return NextResponse.redirect(new URL("/", request.url));
    return NextResponse.next();
  }

  // Server Action login/MFA = POST ke /login → batasi per IP.
  if (isLogin && request.method === "POST") {
    const r = rateLimit(`auth:${clientIp(request)}`, AUTH_LIMIT);
    if (!r.ok) return tooMany(r.retryAfterSec, false);
  }

  const { response, userId, aal } = await refreshSession(request);

  if (!userId) {
    if (isLogin) return response;
    if (isApi) return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Sesi valid tapi MFA belum terverifikasi (aal1): hanya boleh ke /login (langkah MFA).
  if (aal !== "aal2") {
    if (isLogin) return response;
    if (isApi) return NextResponse.json({ error: "MFA belum terverifikasi." }, { status: 403 });
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isLogin) return NextResponse.redirect(new URL("/", request.url));

  if (isApi) {
    const r = rateLimit(`api:${userId}`, USER_API_LIMIT);
    if (!r.ok) return tooMany(r.retryAfterSec, true);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|map-tiles/|maplibre/|fonts/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};

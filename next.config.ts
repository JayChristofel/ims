import type { NextConfig } from "next";

// Sumber tile peta (Panel 2). Ganti/hapus bila memakai tile server internal.
// Basemap: OpenFreeMap (vektor: gaya, tile, sprite, glyph) + Esri ArcGIS Online (citra satelit). Keduanya tanpa API key.
const TILE_HOSTS = "https://tiles.openfreemap.org https://server.arcgisonline.com";

const isDev = process.env.NODE_ENV !== "production";

// CSP ketat untuk app yang client-nya tidak berbicara langsung ke Supabase (semua lewat Route Handler / Server Action).
// 'unsafe-inline' pada script dibutuhkan runtime Next tanpa nonce; migrasi ke CSP berbasis nonce dijadwalkan di Phase 5 (hardening).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  `img-src 'self' data: blob: ${TILE_HOSTS}`,
  `connect-src 'self' ${TILE_HOSTS}${isDev ? " ws: wss:" : ""}`,
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
];

const nextConfig: NextConfig = {
  // Satu saklar: LENSA_BACKEND=1 → backend nyata. Selain itu mode UI (data fiktif di browser, tanpa /api).
  env: { LENSA_UI_MODE: process.env.LENSA_BACKEND === "1" ? "0" : "1" },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    // Alias lama: dashboard sekarang di "/".
    return [{ source: "/dashboard", destination: "/", permanent: false }];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;

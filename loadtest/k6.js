// Load test (k6): `k6 run -e BASE=https://staging.example -e COOKIE='sb-...=...' loadtest/k6.js`
// WAJIB dijalankan terhadap STAGING dengan akun uji aal2 — bukan produksi. COOKIE = cookie sesi Supabase akun uji.
import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  stages: [
    { duration: "1m", target: 25 },
    { duration: "3m", target: 50 },
    { duration: "1m", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<800"],
    // 429 dari rate limiter (100 req/menit/user) diharapkan pada beban tinggi per-user → dihitung terpisah.
  },
};

const BASE = __ENV.BASE;
const params = { headers: { Cookie: __ENV.COOKIE } };
const FRONTS = ["politik", "bersenjata", "clandestine"];

export default function () {
  const f = FRONTS[Math.floor(Math.random() * 3)];
  for (const path of [`/api/intel?front=${f}`, `/api/network?front=${f}`, `/api/movement/waypoints?front=${f}`, `/api/profiling?front=${f}`, `/api/reports?front=${f}`]) {
    const r = http.get(`${BASE}${path}`, params);
    check(r, { "200 atau 429": (x) => x.status === 200 || x.status === 429 });
  }
  sleep(1);
}

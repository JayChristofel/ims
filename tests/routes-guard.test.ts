import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Uji struktural: setiap Route Handler (kecuali /api/health) wajib lewat auth (secured / getApiUser) — mencegah endpoint lupa dilindungi. */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith("route.ts") ? [p] : [];
  });
}

describe("proteksi Route Handler", () => {
  const routes = walk("app/api").filter((p) => !p.includes(`${"health"}`));
  it("menemukan route", () => expect(routes.length).toBeGreaterThan(10));
  for (const r of routes) {
    it(`${r} memeriksa autentikasi`, () => {
      const src = readFileSync(r, "utf8");
      expect(/secured\(|getApiUser\(/.test(src)).toBe(true);
    });
    it(`${r} tidak mengekspor selain handler HTTP`, () => {
      const src = readFileSync(r, "utf8");
      const names = [...src.matchAll(/export (?:async )?(?:function|const) (\w+)/g)].map((m) => m[1]);
      for (const n of names) expect(["GET", "POST", "PATCH", "PUT", "DELETE"]).toContain(n);
    });
  }
});

describe("larangan pola berbahaya", () => {
  const files = [...walk("app"), ...readdirSync("components", { recursive: true }).map(String).filter((f) => f.endsWith(".tsx")).map((f) => join("components", f))];
  it("tidak memakai dangerouslySetInnerHTML", () => {
    for (const f of files) expect(readFileSync(f, "utf8")).not.toContain("dangerouslySetInnerHTML");
  });
  it("service role & DATABASE_URL tidak disebut di komponen client", () => {
    for (const f of readdirSync("components", { recursive: true }).map(String).filter((f) => f.endsWith(".tsx"))) {
      const src = readFileSync(join("components", f), "utf8");
      expect(src).not.toMatch(/SERVICE_ROLE|DATABASE_URL|createAdminClient/);
    }
  });
});

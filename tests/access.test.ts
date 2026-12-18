import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACTION_LABEL, ALL_PERMISSIONS, DEFAULT_ROLES, MODULES, NO_SCOPES, ROLE_ID_RE, isAccessManager, roleSlug, normalizePermissions, sortRoles, togglePermission, withinAccess, type RoleDef } from "@/lib/access";
import { roleCreate, roleUpdate, userUpdate } from "@/lib/validation";

const role = (p: Partial<RoleDef>): RoleDef => ({ id: "x", label: "X", description: "", permissions: [], ...NO_SCOPES, ...p });

describe("izin peran", () => {
  it("normalisasi membuang izin tak dikenal & aksi tanpa Lihat", () => {
    expect(normalizePermissions(["network.create", "network.view", "zzz.view", "profiling.edit"])).toEqual(["network.view", "network.create"]);
  });
  it("toggle: aksi menambahkan Lihat, melepas Lihat melepas semua aksi modul", () => {
    expect(togglePermission([], "network", "edit")).toEqual(["network.view", "network.edit"]);
    expect(togglePermission(["network.view", "network.edit", "profiling.view"], "network", "view")).toEqual(["profiling.view"]);
  });
  it("urutan: izin terbanyak dulu", () => {
    expect(sortRoles([role({ id: "a", label: "B", permissions: ["dashboard.view"] }), role({ id: "b", label: "A", permissions: ALL_PERMISSIONS })]).map((r) => r.id)).toEqual(["b", "a"]);
  });
  it("pengelola akses butuh Lihat + Ubah Manajemen User", () => {
    expect(isAccessManager(role({ permissions: ["users.view", "users.edit"] }))).toBe(true);
    expect(isAccessManager(role({ permissions: ["users.view"] }))).toBe(false);
  });
});

describe("anti-eskalasi", () => {
  const actor = { permissions: ["network.view", "network.create", "users.view", "users.edit"] as RoleDef["permissions"], allFronts: true, crossTeam: false, manageAll: false };
  it("boleh memberi subset izin & cakupan", () => expect(withinAccess(actor, role({ permissions: ["network.view"], allFronts: true }))).toBe(true));
  it("tidak boleh memberi izin yang tidak dimiliki", () => expect(withinAccess(actor, role({ permissions: ["network.delete"] }))).toBe(false));
  it("tidak boleh memberi cakupan yang tidak dimiliki", () => expect(withinAccess(actor, role({ manageAll: true }))).toBe(false));
});

describe("validasi", () => {
  it("peran baru: tanpa tingkat dasar, cakupan default false", () => {
    const v = roleCreate.parse({ label: "Analis Junior", permissions: ["network.view"] });
    expect(v).toMatchObject({ allFronts: false, crossTeam: false, manageAll: false });
  });
  it("ubah peran wajib ada perubahan", () => {
    expect(roleUpdate.safeParse({}).success).toBe(false);
    expect(roleUpdate.safeParse({ manageAll: true }).success).toBe(true);
  });
  it("id peran: slug terbaca", () => {
    expect(userUpdate.safeParse({ role: "analyst" }).success).toBe(true);
    expect(userUpdate.safeParse({ role: "analis_junior_2" }).success).toBe(true);
    expect(userUpdate.safeParse({ role: "root; drop" }).success).toBe(false);
    expect(userUpdate.safeParse({ role: "Analis" }).success).toBe(false);
  });
  it("slug dari nama peran", () => {
    expect(roleSlug("Analis Junior")).toBe("analis_junior");
    expect(roleSlug("  Pengelola Akses (Pusat) ")).toBe("pengelola_akses_pusat");
    expect(roleSlug("Pétugas Lapangan")).toBe("petugas_lapangan");
    expect(roleSlug("!")).toBe("peran_baru");
    expect(roleSlug("A")).toBe("peran_a");
    for (const l of ["Analis Junior", "x".repeat(60), "Tim 1 – Intel", "!"]) expect(ROLE_ID_RE.test(roleSlug(l))).toBe(true);
  });
});

describe("peran awal = peran lama (migrasi tidak mengubah akses)", () => {
  const sql = readFileSync("supabase/migrations/20261218000004_lensa_custom_rbac.sql", "utf8");
  it("cakupan peran lama sama dengan migrasi", () => {
    const has = (scope: string, ids: string[]) => expect(sql).toContain(`${scope} = base_role IN (${ids.map((i) => `'${i}'`).join(", ")})`);
    has("all_fronts", DEFAULT_ROLES.filter((r) => r.allFronts).map((r) => r.id));
    has("cross_team", DEFAULT_ROLES.filter((r) => r.crossTeam).map((r) => r.id));
    expect(DEFAULT_ROLES.filter((r) => r.manageAll).map((r) => r.id)).toEqual(["super_admin"]);
  });
});

describe("katalog izin di database selaras dengan kode", () => {
  const sql = readFileSync("supabase/migrations/20261218000002_lensa_permissions_table.sql", "utf8");
  const rows = [...sql.matchAll(/^ {2}\('([a-z]+\.[a-z]+)', '([a-z]+)', '([a-z]+)', '([^']+)', '([^']+)', (\d+), ARRAY\[([^\]]*)\]::user_role\[\]\)/gm)];
  it("semua izin ada, urutan sama", () => expect(rows.map((r) => r[1])).toEqual(ALL_PERMISSIONS));
  it("label modul & aksi sama", () => {
    for (const r of rows) {
      expect(r[4]).toBe(MODULES.find((m) => m.id === r[2])!.label);
      expect(r[5]).toBe(ACTION_LABEL[r[3] as keyof typeof ACTION_LABEL]);
    }
  });
  it("izin awal tiap peran lama = isi tabel relasi saat migrasi", () => {
    for (const d of DEFAULT_ROLES) {
      const fromSql = rows.filter((r) => r[7].includes(`'${d.id}'`)).map((r) => r[1]);
      expect(fromSql).toEqual(d.permissions);
    }
  });
});

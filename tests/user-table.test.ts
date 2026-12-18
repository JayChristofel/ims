import { describe, expect, it } from "vitest";
import { DEFAULT_USER_QUERY, NONE, pageList, queryUsers, type UserQuery } from "@/lib/user-table";
import type { AdminUserDto } from "@/lib/domain";

const u = (p: Partial<AdminUserDto>): AdminUserDto => ({ id: p.fullName ?? "x", email: null, fullName: "X", role: "viewer", clearance: "biasa", frontAccess: [], unit: null, isActive: true, pending: false, teamCluster: null, ...p });
const users = [
  u({ fullName: "Budi Santoso", email: "budi@x.id", role: "analyst", clearance: "rahasia", frontAccess: ["politik"], teamCluster: "tim_1" }),
  u({ fullName: "Ani", role: "", isActive: false, pending: true, teamCluster: "tim_2" }),
  u({ fullName: "José Ramos", role: "super_admin", clearance: "sangat_rahasia", frontAccess: ["politik", "bersenjata"], unit: "Komando" }),
  u({ fullName: "Citra", role: "viewer", isActive: false }),
];
const label = (id: string) => ({ analyst: "Analyst", super_admin: "Super Admin", viewer: "Viewer" })[id] ?? id;
const run = (p: Partial<UserQuery>) => queryUsers(users, { ...DEFAULT_USER_QUERY, ...p }, label);
const names = (p: Partial<UserQuery>) => run(p).rows.map((r) => r.fullName);

describe("daftar pengguna", () => {
  it("default: menunggu dulu, lalu aktif, lalu nonaktif", () => expect(names({})).toEqual(["Ani", "Budi Santoso", "José Ramos", "Citra"]));
  it("cari nama/email/unit/peran, tanpa beda diakritik & multi kata", () => {
    expect(names({ q: "jose" })).toEqual(["José Ramos"]);
    expect(names({ q: "budi@x" })).toEqual(["Budi Santoso"]);
    expect(names({ q: "komando jos" })).toEqual(["José Ramos"]);
    expect(names({ q: "super admin" })).toEqual(["José Ramos"]);
  });
  it("filter", () => {
    expect(names({ role: NONE })).toEqual(["Ani"]);
    expect(names({ status: "inactive" })).toEqual(["Citra"]);
    expect(names({ team: NONE })).toEqual(["José Ramos", "Citra"]);
    expect(names({ front: "bersenjata" })).toEqual(["José Ramos"]);
    expect(names({ front: NONE })).toEqual(["Ani", "Citra"]);
    expect(names({ clearance: "rahasia", role: "analyst" })).toEqual(["Budi Santoso"]);
  });
  it("urut: clearance turun, peran kosong selalu di akhir", () => {
    expect(names({ sort: "clearance", dir: "desc" })[0]).toBe("José Ramos");
    expect(names({ sort: "role", dir: "asc" }).at(-1)).toBe("Ani");
    expect(names({ sort: "role", dir: "desc" }).at(-1)).toBe("Ani");
    expect(names({ sort: "name", dir: "desc" })).toEqual(["José Ramos", "Citra", "Budi Santoso", "Ani"]);
  });
  it("pagination & halaman di luar batas", () => {
    expect(run({ sort: "name", pageSize: 3, page: 2 })).toMatchObject({ total: 4, pages: 2, page: 2, from: 4, to: 4 });
    expect(run({ pageSize: 3, page: 9 }).page).toBe(2);
    expect(run({ q: "zzz" })).toMatchObject({ total: 0, pages: 1, from: 0, to: 0 });
  });
  it("nomor halaman ringkas", () => {
    expect(pageList(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageList(6, 12)).toEqual([1, "…", 5, 6, 7, "…", 12]);
    expect(pageList(1, 12)).toEqual([1, 2, "…", 12]);
  });
});

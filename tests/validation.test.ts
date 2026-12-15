import { describe, expect, it } from "vitest";
import { edgeCreateSchema, nodeCreateSchema, profileBody, reportCreate, userUpdate, waypointCreateSchema } from "@/lib/validation";

const tag = { front: "politik", source: "tim_khusus", classification: "rahasia" } as const;
const uuid = "00000000-0000-4000-8000-000000000001";

describe("validasi input", () => {
  it("node: tag wajib & label tidak kosong", () => {
    expect(nodeCreateSchema.safeParse({ ...tag, nodeType: "person", label: "A" }).success).toBe(true);
    expect(nodeCreateSchema.safeParse({ ...tag, nodeType: "person", label: " " }).success).toBe(false);
    expect(nodeCreateSchema.safeParse({ nodeType: "person", label: "A" }).success).toBe(false);
  });
  it("node: tipe & klasifikasi di luar enum ditolak", () => {
    expect(nodeCreateSchema.safeParse({ ...tag, nodeType: "x", label: "A" }).success).toBe(false);
    expect(nodeCreateSchema.safeParse({ ...tag, classification: "top", nodeType: "person", label: "A" }).success).toBe(false);
  });
  it("edge: asal ≠ tujuan", () => {
    expect(edgeCreateSchema.safeParse({ ...tag, sourceNode: uuid, targetNode: uuid, edgeType: "command" }).success).toBe(false);
  });
  it("waypoint: rentang koordinat dan hanya URL http(s)", () => {
    const base = { ...tag, entityId: uuid, latitude: -6.2, longitude: 106.8, timestamp: "2026-12-15T10:00:00Z" };
    expect(waypointCreateSchema.safeParse(base).success).toBe(true);
    // Rev 1.3: waypoint wajib terikat ke satu orang.
    expect(waypointCreateSchema.safeParse({ ...base, entityId: undefined }).success).toBe(false);
    expect(waypointCreateSchema.safeParse({ ...base, entityId: "" }).success).toBe(false);
    expect(waypointCreateSchema.safeParse({ ...base, latitude: 91 }).success).toBe(false);
    expect(waypointCreateSchema.safeParse({ ...base, longitude: -181 }).success).toBe(false);
    expect(waypointCreateSchema.safeParse({ ...base, evidenceUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(waypointCreateSchema.safeParse({ ...base, evidenceUrl: "https://example.com/x" }).success).toBe(true);
  });
  it("profil: format tanggal timeline & batas ukuran", () => {
    const ok = { front: "politik", classification: "terbatas", fullName: "N" };
    expect(profileBody.safeParse(ok).success).toBe(true);
    expect(profileBody.safeParse({ ...ok, timeline: [{ date: "15/12/2026", text: "x" }] }).success).toBe(false);
    expect(profileBody.safeParse({ ...ok, aliases: Array(21).fill("a") }).success).toBe(false);
  });
  it("laporan & user", () => {
    expect(reportCreate.safeParse({ front: "politik", reportDate: "2026-12-15", classification: "terbatas" }).success).toBe(true);
    expect(reportCreate.safeParse({ front: "politik", reportDate: "besok", classification: "terbatas" }).success).toBe(false);
    expect(userUpdate.safeParse({}).success).toBe(false);
    expect(userUpdate.safeParse({ role: "root" }).success).toBe(false);
    expect(userUpdate.safeParse({ role: "analyst", frontAccess: ["politik"] }).success).toBe(true);
  });
});

describe("rev 1.4 — sumber input & foto profil", () => {
  it("hanya 3 sumber input yang diterima, selaras dengan klaster tim", async () => {
    const { SOURCES, CLUSTER_SOURCE, TEAM_CLUSTERS } = await import("@/lib/domain");
    expect([...SOURCES]).toEqual(["tim_khusus", "galangan", "bantuan_teknologi"]);
    expect(TEAM_CLUSTERS.map((c) => CLUSTER_SOURCE[c])).toEqual([...SOURCES]);
    for (const old of ["men_on_street", "osint", "sigint", "surveilans_udara", "koordinasi"]) {
      expect(nodeCreateSchema.safeParse({ ...tag, source: old, nodeType: "person", label: "A" }).success).toBe(false);
    }
    expect(nodeCreateSchema.safeParse({ ...tag, source: "galangan", nodeType: "person", label: "A" }).success).toBe(true);
  });

  it("foto profil: data URL JPEG/PNG/WebP, null untuk hapus, selain itu ditolak", () => {
    const base = { front: "politik", classification: "rahasia", fullName: "A" } as const;
    const jpeg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2w==";
    expect(profileBody.safeParse({ ...base, photoUrl: jpeg }).success).toBe(true);
    expect(profileBody.safeParse({ ...base, photoUrl: null }).success).toBe(true);
    expect(profileBody.safeParse(base).success).toBe(true);
    expect(profileBody.safeParse({ ...base, photoUrl: "https://evil.example/x.jpg" }).success).toBe(false);
    expect(profileBody.safeParse({ ...base, photoUrl: "data:image/svg+xml;base64,PHN2Zz4=" }).success).toBe(false);
    expect(profileBody.safeParse({ ...base, photoUrl: `data:image/png;base64,${"A".repeat(600_000)}` }).success).toBe(false);
  });
});

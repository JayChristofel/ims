import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { apiPost } from "@/lib/client-api";
import { mockGet, UI_MODE, UI_MODE_WRITE_MESSAGE } from "@/lib/mock-api";
import { previewProfiles, previewReports } from "@/lib/preview";

// Mode UI tidak boleh menyentuh jaringan sama sekali.
const fetchSpy = vi.fn(() => Promise.reject(new Error("fetch dipanggil di mode UI")));
beforeAll(() => vi.stubGlobal("fetch", fetchSpy));
afterAll(() => vi.unstubAllGlobals());

describe("mode UI: data fiktif di browser", () => {
  it("aktif secara default", () => expect(UI_MODE).toBe(true));

  const profile = previewProfiles("bersenjata")[0]!;
  const report = previewReports("politik")[0]!;
  const urls = [
    "/api/intel?front=politik&sources=humint,osint",
    "/api/intel/counts",
    "/api/network?front=bersenjata",
    "/api/movement/waypoints?front=bersenjata",
    "/api/profiling?front=bersenjata",
    `/api/profiling/${profile.id}`,
    "/api/reports?front=politik",
    `/api/reports/${report.id}`,
    "/api/admin/users",
    "/api/admin/audit",
    "/api/notifications",
    "/api/attachments?resourceType=daily_reports&resourceId=x",
    "/api/laphar?front=bersenjata",
    "/api/incidents?front=bersenjata",
    "/api/kpi?days=30",
    "/api/kpi?days=7&fronts=politik&clusters=timsus",
    "/api/bangsit/snapshot?days=7",
    "/api/bangsit",
  ];
  it.each(urls)("GET %s dijawab tanpa fetch", async (url) => {
    const data = await mockGet<unknown>(url);
    expect(data).toBeTruthy();
  });

  it("hasil berupa salinan (fixture tidak ikut termodifikasi)", async () => {
    const a = await mockGet<{ id: string }[]>("/api/laphar?front=politik");
    a[0]!.id = "rusak";
    const b = await mockGet<{ id: string }[]>("/api/laphar?front=politik");
    expect(b[0]!.id).not.toBe("rusak");
  });

  it("parameter tidak valid → galat 400", async () => {
    await expect(mockGet("/api/network?front=xyz")).rejects.toMatchObject({ status: 400 });
    await expect(mockGet("/api/kpi?from=2026-02-01&to=2026-01-01")).rejects.toMatchObject({ status: 400 });
  });

  it("penulisan ditolak di client dengan pesan mode UI", async () => {
    await expect(apiPost("/api/incidents", {})).rejects.toThrow(UI_MODE_WRITE_MESSAGE);
  });

  it("laporan harian & butir baru disimpan sementara; butir tidak valid ditolak", async () => {
    await expect(apiPost("/api/laphar", {})).rejects.toMatchObject({ status: 400 });
    const { id } = await apiPost<{ id: string }>("/api/reports", { front: "politik", reportDate: "2026-12-16", classification: "rahasia" });
    await expect(mockGet(`/api/reports/${id}`)).resolves.toMatchObject({ id, status: "draft" });
  });

  it("tidak satu pun memanggil fetch", () => expect(fetchSpy).not.toHaveBeenCalled());
});

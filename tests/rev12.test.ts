import { compassName, projectNext } from "@/lib/geo";
import { describe, expect, it } from "vitest";
import type { LapharItemDto, SecurityIncidentDto } from "@/lib/domain";
import { parseCsv } from "@/lib/csv";
import { diceSimilarity, nameScore, similarNames } from "@/lib/fuzzy";
import { guessMapping, mapSubstance, parseDateId } from "@/lib/laphar-import";
import { addDays, byRegency, dailySeries, kpiRows, officerRanking, byPerpetrator, lastDays, monthlyIncidents, monthRange, opsDate, pctDelta, peakDay, substanceCounts, totalRow, victimTotals, withPrevious } from "@/lib/metrics";
import { previewIncidents, previewLaphar } from "@/lib/preview-rev12";
import { incidentCreate, lapharCreate, waypointCreateSchema } from "@/lib/validation";

const item = (o: Partial<LapharItemDto>): LapharItemDto => ({
  id: "x", reportDate: "2026-12-10", front: "bersenjata", teamCluster: "timsus", officerCode: "BW", informant: null, keyFigure: null,
  substancePrimary: "pergerakan", substances: ["pergerakan"], substanceNote: null, summary: "s", remarks: null, locationName: null,
  source: "timsus", classification: "rahasia", status: "submitted", forwardedAt: null, forwardedTo: null, createdAt: "2026-12-10T00:00:00Z", ...o,
});
const inc = (o: Partial<SecurityIncidentDto>): SecurityIncidentDto => ({
  id: "i", occurredAt: "2026-08-16T02:00:00Z", front: "bersenjata", teamCluster: null, locationName: "L", district: null, regency: "Yahukimo", province: "Papua Pegunungan",
  latitude: -4.7, longitude: 139.5, perpetrator: "P", method: "penembakan", methodNote: null, victimsMigrant: 0, victimsOap: 0, victimsSecurity: 0,
  chronology: null, source: "timsus", classification: "rahasia", lapharItemId: null, ...o,
});

describe("periode & tanggal WIT", () => {
  it("opsDate memakai Asia/Jayapura (UTC+9)", () => {
    expect(opsDate("2026-12-14T15:30:00Z")).toBe("2026-12-15");
    expect(opsDate("2026-12-14T14:59:00Z")).toBe("2026-12-14");
  });
  it("addDays melintasi bulan & tahun", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("periode pembanding sepanjang periode berjalan", () => {
    expect(withPrevious("2026-12-09", "2026-12-15")).toEqual({ from: "2026-12-09", to: "2026-12-15", prevFrom: "2026-12-02", prevTo: "2026-12-08" });
    expect(lastDays(7, "2026-12-15").from).toBe("2026-12-09");
  });
  it("monthRange inklusif melintasi tahun", () => {
    expect(monthRange("2025-11", "2026-02")).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
});

describe("KPI pelaporan", () => {
  const items = [
    item({ id: "1", status: "submitted" }),
    item({ id: "2", status: "forwarded", forwardedAt: "2026-12-10T05:00:00Z" }),
    item({ id: "3", status: "draft" }),
    item({ id: "4", teamCluster: "bantek", status: "forwarded", forwardedAt: "2026-12-11T05:00:00Z", reportDate: "2026-12-11" }),
    item({ id: "5", reportDate: "2026-11-01" }),
  ];
  it("draft tidak dihitung; diteruskan dihitung dari forwardedAt; baris total di akhir", () => {
    const rows = kpiRows(items, "2026-12-01", "2026-12-31");
    expect(rows.find((r) => r.teamCluster === "timsus")).toEqual({ teamCluster: "timsus", total: 2, forwarded: 1, ratio: 50 });
    expect(rows.find((r) => r.teamCluster === "tim_2")).toEqual({ teamCluster: "tim_2", total: 0, forwarded: 0, ratio: null });
    expect(totalRow(rows)).toEqual({ teamCluster: null, total: 3, forwarded: 2, ratio: 66.7 });
  });
  it("cakupan klaster membatasi total", () => {
    expect(totalRow(kpiRows(items, "2026-12-01", "2026-12-31", ["bantek"])).total).toBe(1);
  });
  it("seri harian mencakup hari kosong", () => {
    const s = dailySeries(items, "2026-12-09", "2026-12-11");
    expect(s.map((d) => d.total)).toEqual([0, 2, 1]);
  });
  it("pctDelta: pembanding nol → null (kecuali keduanya nol)", () => {
    expect(pctDelta(12, 10)).toBe(20);
    expect(pctDelta(5, 0)).toBeNull();
    expect(pctDelta(0, 0)).toBe(0);
  });
  it("hitung substansi: utama vs semua label", () => {
    const list = [item({ substancePrimary: "pendanaan", substances: ["pendanaan", "konsolidasi"] }), item({})];
    expect(substanceCounts(list).pendanaan).toBe(1);
    expect(substanceCounts(list).konsolidasi).toBe(0);
    expect(substanceCounts(list, false).konsolidasi).toBe(1);
  });
});

describe("agregasi Aksi Gangguan Keamanan", () => {
  const list = [
    inc({ id: "a", victimsMigrant: 2, occurredAt: "2026-08-16T01:00:00Z" }),
    inc({ id: "b", victimsSecurity: 1, occurredAt: "2026-08-16T20:00:00Z" }), // 17 Agu WIT
    inc({ id: "c", regency: "Puncak", victimsOap: 1, occurredAt: "2026-08-17T03:00:00Z" }),
  ];
  it("total korban per kategori", () => {
    expect(victimTotals(list)).toEqual({ security: 1, migrant: 2, oap: 1 });
  });
  it("bulanan memakai tanggal WIT dan menyertakan bulan kosong", () => {
    const m = monthlyIncidents(list, ["2026-07", "2026-08"]);
    expect(m[0].count).toBe(0);
    expect(m[1]).toEqual({ month: "2026-08", count: 3, victims: { security: 1, migrant: 2, oap: 1 } });
  });
  it("peringkat kabupaten & hari lonjakan (WIT)", () => {
    expect(byRegency(list)[0]).toEqual({ regency: "Yahukimo", count: 2, victims: 3 });
    expect(peakDay(list)).toEqual({ date: "2026-08-17", count: 2 });
  });
});

describe("nama mirip (cegah duplikat orang)", () => {
  it("identik & beda huruf besar/tanda baca = 1", () => {
    expect(diceSimilarity("Yonas Wenda", "yonas  WENDA.")).toBe(1);
  });
  it("salah ketik tetap terdeteksi, nama berbeda tidak", () => {
    expect(nameScore("Yonas Wendah", "Yonas Wenda")).toBeGreaterThan(0.7);
    expect(nameScore("Markus Tabuni", "Yonas Wenda")).toBeLessThan(0.4);
  });
  it("cocok lewat alias & potongan nama", () => {
    expect(nameScore("Wenda", "Yonas Wenda")).toBeGreaterThanOrEqual(0.9);
    expect(nameScore("Komandan Y", "Budi", ["Komandan Y"])).toBe(1);
  });
  it("query < 3 huruf diabaikan; hasil terurut", () => {
    const list = [{ fullName: "Yonas Wenda", aliases: [] }, { fullName: "Yonas Wanda", aliases: [] }, { fullName: "Lain", aliases: [] }];
    expect(similarNames("Yo", list)).toEqual([]);
    expect(similarNames("Yonas Wenda", list).map((x) => x.item.fullName)).toEqual(["Yonas Wenda", "Yonas Wanda"]);
  });
});

describe("impor rekap laporan harian", () => {
  it("parser CSV: kutip, koma dalam sel, titik-koma Excel, BOM", () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\n')).toEqual([["a", "b"], ["x, y", 'say "hi"']]);
    expect(parseCsv("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("menebak kolom rekap manual", () => {
    const m = guessMapping(["No", "Tanggal", "Petugas", "Sumber", "Tokoh YDM / Sas Antara", "Klaster", "Inti Laporan", "Ket."]);
    expect(m).toMatchObject({ reportDate: 1, officerCode: 2, informant: 3, keyFigure: 4, substance: 5, summary: 6, remarks: 7 });
  });
  it("tanggal Indonesia & klaster bebas", () => {
    expect(parseDateId("1/7/2026")).toBe("2026-07-01");
    expect(parseDateId("2026-7-1")).toBe("2026-07-01");
    expect(parseDateId("kemarin")).toBeNull();
    expect(mapSubstance("Pergerakan").substance).toBe("pergerakan");
    expect(mapSubstance("SBM")).toEqual({ substance: "lainnya", note: "Kode asal: SBM" });
  });
});

describe("validasi rev 1.2–1.3", () => {
  const tag = { front: "bersenjata", source: "timsus", classification: "rahasia" };
  const item = { ...tag, teamCluster: "timsus", reportDate: "2026-12-15", officerCode: "BW", summary: "Isi", substances: ["pergerakan"], substancePrimary: "pergerakan" };
  it("butir laporan harian: utama harus termasuk pilihan; 'lainnya' wajib keterangan; minimal Terbatas", () => {
    expect(lapharCreate.safeParse(item).success).toBe(true);
    expect(lapharCreate.safeParse({ ...item, substancePrimary: "pendanaan" }).success).toBe(false);
    expect(lapharCreate.safeParse({ ...item, substances: ["lainnya"], substancePrimary: "lainnya" }).success).toBe(false);
    expect(lapharCreate.safeParse({ ...item, classification: "biasa" }).success).toBe(false);
  });
  it("kejadian: korban tidak negatif", () => {
    const base = { ...tag, occurredAt: "2026-08-16T10:00:00+09:00", locationName: "L", regency: "Yahukimo", province: "Papua Pegunungan", latitude: -4.7, longitude: 139.5, perpetrator: "P", method: "penembakan", victimsMigrant: 1, victimsOap: 0, victimsSecurity: 0 };
    expect(incidentCreate.safeParse(base).success).toBe(true);
    expect(incidentCreate.safeParse({ ...base, victimsOap: -1 }).success).toBe(false);
  });
  it("waypoint wajib milik satu orang", () => {
    const wp = { ...tag, latitude: 1, longitude: 1, timestamp: "2026-12-15T10:00:00Z" };
    expect(waypointCreateSchema.safeParse(wp).success).toBe(false);
  });
});

describe("data pratinjau", () => {
  it("deterministik & valid", () => {
    const a = previewLaphar("bersenjata", "2026-12-15"), b = previewLaphar("bersenjata", "2026-12-15");
    expect(a).toBe(b);
    expect(a.length).toBe(210);
    for (const i of a) {
      expect(i.substances).toContain(i.substancePrimary);
      expect(i.status === "forwarded").toBe(i.forwardedAt !== null);
    }
    const inc = previewIncidents("bersenjata", "2026-12-15");
    expect(inc.some((i) => opsDate(i.occurredAt) === "2026-08-17")).toBe(true);
    expect(inc.every((i) => opsDate(i.occurredAt) <= "2026-12-15")).toBe(true);
  });
});

describe("revisi 1.5: personil produktif, jumlah aksi per pelaku, arah gerak", () => {
  it("peringkat personil mengabaikan draft dan luar periode", () => {
    const rows = officerRanking(
      [
        item({ id: "a", officerCode: "BW" }),
        item({ id: "b", officerCode: "bw ", status: "forwarded" }),
        item({ id: "c", officerCode: "RK" }),
        item({ id: "d", officerCode: "RK", status: "draft" }),
        item({ id: "e", officerCode: "RK", reportDate: "2026-11-01" }),
      ],
      "2026-12-01",
      "2026-12-31",
    );
    expect(rows).toEqual([
      { officerCode: "BW", teamCluster: "timsus", total: 2, forwarded: 1 },
      { officerCode: "RK", teamCluster: "timsus", total: 1, forwarded: 0 },
    ]);
  });

  it("jumlah aksi per pelaku menyatukan beda kapital & spasi", () => {
    const rows = byPerpetrator([inc({ id: "1", perpetrator: "Pok Maleo" }), inc({ id: "2", perpetrator: " pok  maleo " }), inc({ id: "3", perpetrator: "Pok Kasuari" })]);
    expect(rows.map((r) => [r.perpetrator, r.count])).toEqual([["Pok Maleo", 2], ["Pok Kasuari", 1]]);
  });

  it("perkiraan arah meneruskan segmen terakhir", () => {
    const next = projectNext([{ lat: 0, lng: 100 }, { lat: 0, lng: 101 }]);
    expect(next?.bearing).toBeCloseTo(90, 0);
    expect(compassName(next!.bearing)).toBe("timur");
    expect(next?.to.lng).toBeCloseTo(102, 1);
    expect(projectNext([{ lat: 0, lng: 100 }])).toBeNull();
  });
});

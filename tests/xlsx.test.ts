import { describe, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { bangsitSheets } from "@/lib/bangsit-xlsx";
import { previewBangsitSnapshot } from "@/lib/preview-api";
import { buildXlsx } from "@/lib/xlsx";

describe("ekspor Excel Bangsit", () => {
  const snapshot = previewBangsitSnapshot({})!;
  const sheets = bangsitSheets(snapshot, { title: "Uji <&>", narrative: { alarm: "=1+1", kesimpulan: "baris\ndua", insight: "" }, exporter: "Uji", exportedAt: "kini", targets: [] });

  it("memuat satu sheet per bagian dan arsip ZIP yang sah", () => {
    expect(sheets.map((s) => s.name)).toEqual(["Ringkasan", "Aksi Gangguan", "Wilayah", "Tren Bulanan", "Substansi", "KPI Tim", "Aktor", "Pergerakan"]);
    const bytes = buildXlsx(sheets);
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    if (process.env.XLSX_OUT) writeFileSync(process.env.XLSX_OUT, bytes);
  });
});

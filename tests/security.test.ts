import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";
import { decryptFile, encryptFile } from "@/lib/crypto/files";
import { renderPdf } from "@/lib/pdf";
import { ALLOWED_TRANSITIONS } from "@/lib/reports";
import { isUiPreview } from "@/lib/preview";
import { passwordPolicy } from "@/lib/auth/password-policy";

describe("enkripsi lampiran (AES-256-GCM envelope)", () => {
  beforeEach(() => { process.env.FILE_ENCRYPTION_KEY = randomBytes(32).toString("base64"); });

  it("round-trip dan ciphertext berbeda dari plaintext", () => {
    const plain = Buffer.from("dokumen rahasia ".repeat(500));
    const e = encryptFile(plain);
    expect(e.ciphertext.equals(plain)).toBe(false);
    expect(decryptFile(e.ciphertext, { iv: e.iv, tag: e.tag, wrappedKey: e.wrappedKey }).equals(plain)).toBe(true);
  });
  it("menolak ciphertext yang dimodifikasi", () => {
    const e = encryptFile(Buffer.from("abc".repeat(100)));
    const bad = Buffer.from(e.ciphertext);
    bad[0] ^= 1;
    expect(() => decryptFile(bad, { iv: e.iv, tag: e.tag, wrappedKey: e.wrappedKey })).toThrow();
  });
  it("menolak kunci master yang salah", () => {
    const e = encryptFile(Buffer.from("x"));
    process.env.FILE_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    expect(() => decryptFile(e.ciphertext, { iv: e.iv, tag: e.tag, wrappedKey: e.wrappedKey })).toThrow();
  });
  it("menolak kunci master yang bukan 32 byte", () => {
    process.env.FILE_ENCRYPTION_KEY = Buffer.from("pendek").toString("base64");
    expect(() => encryptFile(Buffer.from("x"))).toThrow(/FILE_ENCRYPTION_KEY/);
  });
});

describe("CSV", () => {
  it("menetralkan formula injection", () => {
    for (const bad of ["=1+1", "+cmd", "-2", "@SUM(A1)"]) expect(csvCell(bad)).toBe(`"'${bad}"`);
  });
  it("meng-escape tanda kutip dan menyusun baris", () => {
    expect(csvCell('a"b')).toBe('"a""b"');
    expect(toCsv(["h"], [["x"], [null]])).toBe('"h"\r\n"x"\r\n""');
  });
});

describe("alur status laporan", () => {
  it("hanya mengizinkan jalur sah", () => {
    expect(ALLOWED_TRANSITIONS.draft).toEqual(["review"]);
    expect(ALLOWED_TRANSITIONS.review).toEqual(["draft", "approved"]);
    expect(ALLOWED_TRANSITIONS.approved).toEqual(["distributed"]);
    expect(ALLOWED_TRANSITIONS.distributed).toEqual([]);
  });
  it("tidak ada lompatan draft→approved/distributed", () => {
    expect(ALLOWED_TRANSITIONS.draft).not.toContain("approved");
    expect(ALLOWED_TRANSITIONS.draft).not.toContain("distributed");
  });
});

describe("mode pratinjau UI", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("mati secara default", () => { vi.stubEnv("UI_PREVIEW", ""); expect(isUiPreview()).toBe(false); });
  it("menyala hanya di non-production", () => {
    vi.stubEnv("UI_PREVIEW", "1");
    vi.stubEnv("NODE_ENV", "development");
    expect(isUiPreview()).toBe(true);
  });
  it("TIDAK menyala di production walau flag diset", () => {
    vi.stubEnv("UI_PREVIEW", "1");
    vi.stubEnv("NODE_ENV", "production");
    expect(isUiPreview()).toBe(false);
  });
});
describe("kebijakan password", () => {
  it("menolak password lemah", () => { expect(passwordPolicy.safeParse("abc").success).toBe(false); });
  it("menerima password kuat", () => { expect(passwordPolicy.safeParse("Kuat-Sekali#2026xyz").success).toBe(true); });
});

describe("PDF", () => {
  it("menghasilkan PDF valid, termasuk teks panjang dan karakter non-Latin-1", async () => {
    const bytes = await renderPdf({
      title: "Laporan Uji", classificationLabel: "Rahasia",
      sections: [{ heading: "Isi", text: `${"kata ".repeat(2000)}\n日本語 emoji 😀 ${"x".repeat(300)}` }],
      watermark: "RAHASIA · tester", footer: "uji",
    });
    expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(1000);
  });
});

/** Render PDF (pdf-lib, tanpa API Node) — dipakai server (lib/pdf.ts) dan, di mode UI, langsung di browser. */
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont } from "pdf-lib";

export interface PdfSection {
  heading: string;
  text: string;
}

export interface PdfInput {
  title: string;
  subtitle?: string;
  classificationLabel: string;
  sections: PdfSection[];
  /** Teks watermark diagonal (mis. nama user + waktu ekspor) — untuk pelacakan kebocoran. */
  watermark: string;
  footer: string;
}

/** Font standar PDF hanya mendukung WinAnsi/Latin-1; karakter lain diganti agar tidak melempar error. */
const clean = (s: string) => s.replace(/\r/g, "").replace(/[^\n\t\x20-\x7E\xA0-\xFF]/g, "?");

function wrap(text: string, font: PDFFont, size: number, maxW: number): string[] {
  const out: string[] = [];
  for (const para of clean(text).split("\n")) {
    if (para.trim() === "") {
      out.push("");
      continue;
    }
    let line = "";
    for (const word of para.split(/\s+/)) {
      // Pecah kata yang lebih panjang dari lebar halaman.
      let w = word;
      while (font.widthOfTextAtSize(w, size) > maxW) {
        let i = w.length - 1;
        while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > maxW) i--;
        if (line) out.push(line);
        out.push(w.slice(0, i));
        line = "";
        w = w.slice(i);
      }
      const next = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(next, size) <= maxW) line = next;
      else {
        out.push(line);
        line = w;
      }
    }
    out.push(line);
  }
  return out;
}

export async function renderPdf(input: PdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(clean(input.title));
  doc.setCreator("LENSA IMS");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const W = 595.28;
  const H = 841.89;
  const M = 56;
  const maxW = W - M * 2;
  let page = doc.addPage([W, H]);
  let y = H - M;

  const stamp = (p: typeof page) => {
    p.drawText(clean(input.watermark), { x: 90, y: 250, size: 34, font: bold, color: rgb(0.85, 0.85, 0.88), rotate: degrees(35), opacity: 0.55 });
    p.drawText(clean(input.classificationLabel).toUpperCase(), { x: M, y: H - 30, size: 9, font: bold, color: rgb(0.6, 0.1, 0.1) });
    p.drawText(clean(input.footer), { x: M, y: 28, size: 8, font, color: rgb(0.4, 0.4, 0.45) });
  };
  stamp(page);

  const ensure = (need: number) => {
    if (y - need < M) {
      page = doc.addPage([W, H]);
      stamp(page);
      y = H - M;
    }
  };

  for (const l of wrap(input.title, bold, 18, maxW)) {
    ensure(24);
    page.drawText(l, { x: M, y, size: 18, font: bold, color: rgb(0.05, 0.08, 0.15) });
    y -= 24;
  }
  if (input.subtitle) {
    page.drawText(clean(input.subtitle), { x: M, y, size: 10, font, color: rgb(0.3, 0.3, 0.35) });
    y -= 22;
  }

  for (const s of input.sections) {
    ensure(40);
    y -= 8;
    page.drawText(clean(s.heading), { x: M, y, size: 12, font: bold, color: rgb(0.1, 0.2, 0.45) });
    y -= 6;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: rgb(0.7, 0.72, 0.8) });
    y -= 16;
    for (const l of wrap(s.text || "(kosong)", font, 10, maxW)) {
      ensure(14);
      if (l) page.drawText(l, { x: M, y, size: 10, font, color: rgb(0.08, 0.08, 0.1) });
      y -= 14;
    }
  }
  return doc.save();
}

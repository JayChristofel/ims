import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge perlu tahu token ukuran teks kustom (app/globals.css: --text-label-sm, dst.).
 * Tanpa ini `text-label-sm` dianggap kelas warna dan terbuang saat digabung dengan `text-red-100`,
 * sehingga badge/chip/tombol mewarisi ukuran teks induk (terlalu besar).
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["body-sm", "body-md", "body-lg", "label-sm", "label-md", "label-lg", "mono-sm", "mono-md", "title-md", "headline-md", "headline-lg", "display-lg"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Waktu relatif ringkas untuk kolom sempit: "baru saja", "9 jam lalu", "3 hari lalu". */
export function relTime(iso: string, now: number) {
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (m < 60) return m < 2 ? "baru saja" : `${m} menit lalu`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} jam lalu` : `${Math.round(h / 24)} hari lalu`;
}

"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { Icon } from "@/components/ui/icon";

const POINTS = [
  { icon: "encrypted", t: "Enkripsi AES-256", d: "Lampiran & kanal data" },
  { icon: "verified_user", t: "MFA wajib", d: "TOTP untuk seluruh akun" },
  { icon: "policy", t: "Audit penuh", d: "Setiap akses tercatat" },
];

/** Poin keamanan di panel kiri; hanya tampil di halaman masuk, tidak di pendaftaran. */
export function SecurityPoints() {
  if (useSelectedLayoutSegment() === "signup") return null;
  return (
    <ul className="flex flex-col gap-gutter-md">
      {POINTS.map((x) => (
        <li key={x.t} className="flex items-center gap-gutter-md">
          <span className="icon-tile h-10 w-10 shrink-0"><Icon name={x.icon} className="text-[20px]" /></span>
          <span className="flex flex-col">
            <span className="font-label text-label-lg text-dark-on-surface">{x.t}</span>
            <span className="text-body-sm text-dark-on-surface-variant">{x.d}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

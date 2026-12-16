/**
 * Simpanan sementara mode UI untuk laporan: laporan & butir baru beserta lampirannya hidup di memori tab
 * (hilang saat dimuat ulang), plus contoh foto/video fiktif agar tampilan media bisa dinilai.
 */
import type { AttachmentDto, Classification, LapharItemDto, ReportDetailDto } from "@/lib/domain";

export const sessionReports: ReportDetailDto[] = [];
export const sessionLaphar: LapharItemDto[] = [];
const files = new Map<string, AttachmentDto[]>();
let seq = 0;

export const sessionId = () => `00000000-0000-4000-9000-${String(++seq).padStart(12, "0")}`;

const SAMPLES = [
  { fileName: "foto-lokasi.svg", mimeType: "image/svg+xml" },
  { fileName: "foto-pertemuan.svg", mimeType: "image/svg+xml" },
  { fileName: "rekaman.webm", mimeType: "video/webm" },
];

/** Semua laporan fiktif punya contoh media; butir laporan hanya sepertiganya. */
function samples(resourceType: string, resourceId: string): AttachmentDto[] {
  if (resourceId.startsWith("00000000-0000-4000-9000-")) return [];
  const has = resourceType === "daily_reports" || (resourceType === "laphar_items" && parseInt(resourceId.slice(-4), 16) % 3 === 0);
  if (!has) return [];
  return SAMPLES.map((s, i) => ({ ...s, id: `contoh-${i}-${resourceId}`, url: `/sample/${s.fileName}`, fileSize: null, classification: "terbatas", createdAt: new Date(0).toISOString() }));
}

export function sessionAttachments(resourceType: string, resourceId: string): AttachmentDto[] {
  return [...samples(resourceType, resourceId), ...(files.get(`${resourceType}:${resourceId}`) ?? [])];
}

export const mediaCount = (resourceType: string, resourceId: string) => sessionAttachments(resourceType, resourceId).length;

export function addSessionFile(resourceType: string, resourceId: string, file: File, classification: Classification) {
  const key = `${resourceType}:${resourceId}`;
  const dto: AttachmentDto = { id: sessionId(), fileName: file.name, fileSize: file.size, mimeType: file.type, classification, createdAt: new Date().toISOString(), url: URL.createObjectURL(file) };
  files.set(key, [...(files.get(key) ?? []), dto]);
}

/** true bila lampiran sementara ditemukan dan dibuang (contoh bawaan tidak bisa dihapus). */
export function removeSessionFile(id: string): boolean {
  for (const [key, list] of files) {
    const hit = list.find((a) => a.id === id);
    if (!hit) continue;
    if (hit.url) URL.revokeObjectURL(hit.url);
    files.set(key, list.filter((a) => a !== hit));
    return true;
  }
  return false;
}

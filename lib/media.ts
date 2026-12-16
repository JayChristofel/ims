/** Batas & tipe lampiran — dipakai bersama oleh form (klien) dan API (server). */
export const PHOTO_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const VIDEO_MIME = ["video/mp4", "video/webm", "video/quicktime"] as const;
export const DOCUMENT_MIME = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
] as const;
/** Ekstensi dokumen: tipe MIME dari browser tidak konsisten untuk .txt/.csv/.xlsx. */
const DOCUMENT_EXT = /\.(pdf|docx|xlsx|txt|csv)$/i;

const MB = 1024 * 1024;
export const MAX_PHOTO_BYTES = 10 * MB;
export const MAX_VIDEO_BYTES = 50 * MB;
export const MAX_DOCUMENT_BYTES = 10 * MB;
/** Lampiran profil (Anteseden): di-host di server sendiri, batasnya lebih longgar. */
export const MAX_PROFILE_BYTES = 100 * MB;
export const MAX_FILES = 10;

export const ACCEPT = [...PHOTO_MIME, ...VIDEO_MIME, ".pdf,.docx,.xlsx,.txt,.csv"].join(",");

export const isVideo = (mime: string) => (VIDEO_MIME as readonly string[]).includes(mime);
export const isPhoto = (mime: string) => (PHOTO_MIME as readonly string[]).includes(mime);

/** Pesan penolakan, atau null bila file boleh dipilih. `maxBytes` menggantikan batas per jenis. */
export function fileError(file: { name: string; type: string; size: number }, maxBytes?: number): string | null {
  const kind = isPhoto(file.type) ? MAX_PHOTO_BYTES : isVideo(file.type) ? MAX_VIDEO_BYTES : DOCUMENT_EXT.test(file.name) ? MAX_DOCUMENT_BYTES : null;
  if (kind === null) return `${file.name}: hanya foto (JPG/PNG/WebP), video (MP4/WebM/MOV), atau dokumen (PDF/DOCX/XLSX/TXT/CSV).`;
  const max = maxBytes ?? kind;
  if (file.size === 0 || file.size > max) return `${file.name}: ukuran melebihi ${max / MB} MB atau file kosong.`;
  return null;
}

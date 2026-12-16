/** Batas & tipe foto/video lampiran — dipakai bersama oleh form (klien) dan API (server). */
export const PHOTO_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const VIDEO_MIME = ["video/mp4", "video/webm", "video/quicktime"] as const;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const MAX_MEDIA_FILES = 10;

export const isVideo = (mime: string) => (VIDEO_MIME as readonly string[]).includes(mime);
export const isPhoto = (mime: string) => (PHOTO_MIME as readonly string[]).includes(mime);

/** Pesan penolakan, atau null bila file boleh dipilih. */
export function mediaError(file: { name: string; type: string; size: number }): string | null {
  if (!isPhoto(file.type) && !isVideo(file.type)) return `${file.name}: hanya foto JPG/PNG/WebP atau video MP4/WebM/MOV.`;
  const max = isVideo(file.type) ? MAX_VIDEO_BYTES : MAX_PHOTO_BYTES;
  if (file.size === 0 || file.size > max) return `${file.name}: ukuran melebihi ${max / 1024 / 1024} MB atau file kosong.`;
  return null;
}

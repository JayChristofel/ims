/**
 * Foto profil: diproses di browser sebelum dikirim.
 * - Hanya JPEG/PNG/WebP, maksimal 8 MB file asli.
 * - Dipotong persegi di tengah lalu diperkecil ke 480×480, disimpan ulang sebagai JPEG.
 *   Encode ulang lewat canvas sekaligus membuang metadata EXIF (mis. koordinat GPS & perangkat).
 * Hasilnya data URL (±30–80 KB) yang divalidasi server dengan `photoDataUrl` di lib/validation.ts.
 */
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
export const PHOTO_SIZE = 480;
/** Batas panjang data URL yang diterima server (~375 KB biner). */
export const PHOTO_MAX_CHARS = 500_000;
export const PHOTO_DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export class PhotoError extends Error {}

export async function processPhoto(file: File): Promise<string> {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) throw new PhotoError("Format foto harus JPG, PNG, atau WebP.");
  if (file.size > PHOTO_MAX_BYTES) throw new PhotoError("Ukuran foto maksimal 8 MB.");
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new PhotoError("Berkas tidak dapat dibaca sebagai gambar.");
  }
  const side = Math.min(bmp.width, bmp.height);
  const out = Math.min(PHOTO_SIZE, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PhotoError("Browser tidak mendukung pemrosesan gambar.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
  bmp.close();
  for (const q of [0.86, 0.75, 0.6]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length <= PHOTO_MAX_CHARS) return url;
  }
  throw new PhotoError("Foto terlalu besar setelah dikompresi.");
}

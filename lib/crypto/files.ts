import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Envelope encryption lampiran: setiap file punya kunci data acak (AES-256-GCM); kunci data dibungkus
 * kunci master (FILE_ENCRYPTION_KEY, 32 byte base64) dan disimpan di file_attachments. Payload di Storage = ciphertext.
 * Kunci master TIDAK ada di database/Storage → kebocoran bucket saja tidak membuka isi file.
 */
function master(): Buffer {
  const raw = process.env.FILE_ENCRYPTION_KEY;
  const key = raw ? Buffer.from(raw, "base64") : null;
  if (!key || key.length !== 32) {
    throw new Error("FILE_ENCRYPTION_KEY tidak valid (butuh 32 byte base64: `openssl rand -base64 32`).");
  }
  return key;
}

export interface EncryptedFile {
  ciphertext: Buffer;
  iv: string;
  tag: string;
  wrappedKey: string;
}

export function encryptFile(plain: Buffer): EncryptedFile {
  const dataKey = randomBytes(32);
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", dataKey, iv);
  const ciphertext = Buffer.concat([c.update(plain), c.final()]);
  const tag = c.getAuthTag();

  const wIv = randomBytes(12);
  const w = createCipheriv("aes-256-gcm", master(), wIv);
  const wrapped = Buffer.concat([w.update(dataKey), w.final()]);
  const wrappedKey = Buffer.concat([wIv, w.getAuthTag(), wrapped]).toString("base64");

  return { ciphertext, iv: iv.toString("base64"), tag: tag.toString("base64"), wrappedKey };
}

export function decryptFile(ciphertext: Buffer, meta: { iv: string; tag: string; wrappedKey: string }): Buffer {
  const blob = Buffer.from(meta.wrappedKey, "base64");
  const w = createDecipheriv("aes-256-gcm", master(), blob.subarray(0, 12));
  w.setAuthTag(blob.subarray(12, 28));
  const dataKey = Buffer.concat([w.update(blob.subarray(28)), w.final()]);

  const d = createDecipheriv("aes-256-gcm", dataKey, Buffer.from(meta.iv, "base64"));
  d.setAuthTag(Buffer.from(meta.tag, "base64"));
  return Buffer.concat([d.update(ciphertext), d.final()]);
}

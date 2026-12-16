import { describe, expect, it } from "vitest";
import { fileError, MAX_PHOTO_BYTES, MAX_PROFILE_BYTES, MAX_VIDEO_BYTES } from "@/lib/media";

describe("fileError", () => {
  it("menerima foto, video, dan dokumen dalam batas", () => {
    expect(fileError({ name: "a.jpg", type: "image/jpeg", size: MAX_PHOTO_BYTES })).toBeNull();
    expect(fileError({ name: "a.mp4", type: "video/mp4", size: MAX_VIDEO_BYTES })).toBeNull();
    expect(fileError({ name: "rekap.XLSX", type: "", size: 10 })).toBeNull();
  });
  it("menolak tipe lain, file kosong, dan ukuran berlebih", () => {
    expect(fileError({ name: "a.exe", type: "application/x-msdownload", size: 10 })).not.toBeNull();
    expect(fileError({ name: "a.jpg", type: "image/jpeg", size: 0 })).not.toBeNull();
    expect(fileError({ name: "a.pdf", type: "application/pdf", size: MAX_PHOTO_BYTES + 1 })).not.toBeNull();
  });
  it("batas khusus profil menggantikan batas per jenis", () => {
    expect(fileError({ name: "a.pdf", type: "application/pdf", size: MAX_PROFILE_BYTES }, MAX_PROFILE_BYTES)).toBeNull();
    expect(fileError({ name: "a.mp4", type: "video/mp4", size: MAX_PROFILE_BYTES + 1 }, MAX_PROFILE_BYTES)).not.toBeNull();
  });
});

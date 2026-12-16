import { describe, expect, it } from "vitest";
import { MAX_PHOTO_BYTES, MAX_VIDEO_BYTES, mediaError } from "@/lib/media";

describe("mediaError", () => {
  it("menerima foto & video dalam batas", () => {
    expect(mediaError({ name: "a.jpg", type: "image/jpeg", size: MAX_PHOTO_BYTES })).toBeNull();
    expect(mediaError({ name: "a.mp4", type: "video/mp4", size: MAX_VIDEO_BYTES })).toBeNull();
  });
  it("menolak tipe lain, file kosong, dan ukuran berlebih", () => {
    expect(mediaError({ name: "a.pdf", type: "application/pdf", size: 10 })).not.toBeNull();
    expect(mediaError({ name: "a.jpg", type: "image/jpeg", size: 0 })).not.toBeNull();
    expect(mediaError({ name: "a.jpg", type: "image/jpeg", size: MAX_PHOTO_BYTES + 1 })).not.toBeNull();
    expect(mediaError({ name: "a.mp4", type: "video/mp4", size: MAX_VIDEO_BYTES + 1 })).not.toBeNull();
  });
});

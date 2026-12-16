import { afterEach, describe, expect, it, vi } from "vitest";
import { toast, useToastStore } from "@/stores/toast-store";

afterEach(() => {
  for (const t of useToastStore.getState().toasts) useToastStore.getState().dismiss(t.id);
  vi.useRealTimers();
});

describe("toast", () => {
  it("sukses hilang sendiri, error bertahan, pesan sama tidak ditumpuk", () => {
    vi.useFakeTimers();
    toast("success", "Disimpan.");
    toast("success", "Disimpan.");
    toast("error", "Gagal.");
    expect(useToastStore.getState().toasts.map((t) => t.message)).toEqual(["Disimpan.", "Gagal."]);
    vi.advanceTimersByTime(4000);
    expect(useToastStore.getState().toasts.map((t) => t.message)).toEqual(["Gagal."]);
  });
  it("paling banyak 4 tampil", () => {
    for (const m of ["1", "2", "3", "4", "5"]) toast("error", m);
    expect(useToastStore.getState().toasts.map((t) => t.message)).toEqual(["2", "3", "4", "5"]);
  });
});

import { useSyncExternalStore } from "react";

/** Singkatan zona waktu perangkat pengguna ("WIB", "WITA", "WIT", atau "GMT+…"). */
export const zoneLabel = (d: Date = new Date()): string =>
  new Intl.DateTimeFormat("id-ID", { timeZoneName: "short" }).formatToParts(d).find((p) => p.type === "timeZoneName")?.value ?? "";

const noop = () => () => {};

/** Versi aman-hidrasi untuk komponen yang ikut diprerender: kosong di server, zona perangkat di browser. */
export const useZoneLabel = (): string => useSyncExternalStore(noop, zoneLabel, () => "");

/** Nilai untuk <input type="datetime-local"> dalam waktu perangkat. */
export const localInputValue = (d: Date = new Date()): string => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

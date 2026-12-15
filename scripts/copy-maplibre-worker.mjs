// Salin worker MapLibre ke public/ agar dapat dimuat dari origin sendiri.
// MapLibre v6 memuat worker sebagai modul terpisah (maplibre-gl-worker.mjs) relatif terhadap bundle-nya;
// bundler Next tidak menyertakan file itu, sehingga tanpa salinan ini peta tidak merender tile sama sekali.
// Dijalankan otomatis lewat predev/prebuild, jadi versinya selalu sama dengan paket yang terpasang.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("maplibre-gl/package.json"));
const out = join(process.cwd(), "public", "maplibre");
mkdirSync(out, { recursive: true });
copyFileSync(join(dist, "dist", "maplibre-gl-worker.mjs"), join(out, "maplibre-gl-worker.mjs"));
console.log("maplibre worker → public/maplibre/maplibre-gl-worker.mjs");

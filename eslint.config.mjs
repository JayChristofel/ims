import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "loadtest/**", // skrip k6 (runtime k6, bukan Next)
    "public/maplibre/**", // worker MapLibre (vendor, ter-minify) yang disalin otomatis; bukan kode proyek
  ]),
]);

export default eslintConfig;

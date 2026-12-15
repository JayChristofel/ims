import { defineConfig } from "drizzle-kit";

// drizzle-kit dipakai untuk introspeksi/diff (`npx drizzle-kit check|introspect`), BUKAN untuk migrasi:
// DDL + RLS + trigger dikelola di supabase/migrations/*.sql.
export default defineConfig({
  dialect: "postgresql",
  schema: "./drizzle/schema.ts",
  out: "./drizzle/generated",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});

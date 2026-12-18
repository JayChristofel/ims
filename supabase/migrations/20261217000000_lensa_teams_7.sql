-- LENSA rev 1.5 — sumber input = 7 tim: Tim 1–5, Timsus, Tim Bantek.
-- Menggantikan rancangan 3 sumber (belum pernah diterapkan).
-- Pemetaan data lama (periksa dulu; asal "Tim 1–5" tidak bisa diturunkan dari nilai lama):
--   timsus ← tim_khusus
--   bantek ← osint, sigint, surveilans_udara
--   tim_1  ← men_on_street, koordinasi
-- Postgres tidak bisa menghapus nilai enum, jadi tipe dibuat ulang dan kolom dipetakan.

BEGIN;

ALTER TYPE source_type RENAME TO source_type_old;
CREATE TYPE source_type AS ENUM ('tim_1', 'tim_2', 'tim_3', 'tim_4', 'tim_5', 'timsus', 'bantek');

CREATE OR REPLACE FUNCTION pg_temp.map_source(s source_type_old) RETURNS source_type
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE s::text
    WHEN 'tim_khusus' THEN 'timsus'
    WHEN 'men_on_street' THEN 'tim_1'
    WHEN 'koordinasi' THEN 'tim_1'
    ELSE 'bantek'
  END::source_type
$$;

ALTER TABLE public.intel_entries  ALTER COLUMN source TYPE source_type USING pg_temp.map_source(source);
ALTER TABLE public.movement_waypoints ALTER COLUMN source TYPE source_type USING pg_temp.map_source(source);

DROP FUNCTION pg_temp.map_source(source_type_old);
DROP TYPE source_type_old;

COMMIT;

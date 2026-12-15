-- LENSA rev 1.4 — sumber input disederhanakan dari 6 menjadi 3, selaras dengan klaster tim:
--   tim_khusus         ← tim_khusus
--   galangan           ← men_on_street, koordinasi
--   bantuan_teknologi  ← osint, sigint, surveilans_udara
-- Postgres tidak bisa menghapus nilai enum, jadi tipe dibuat ulang dan kolom dipetakan.

BEGIN;

ALTER TYPE source_type RENAME TO source_type_old;
CREATE TYPE source_type AS ENUM ('tim_khusus', 'galangan', 'bantuan_teknologi');

CREATE OR REPLACE FUNCTION pg_temp.map_source(s source_type_old) RETURNS source_type
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE s::text
    WHEN 'tim_khusus' THEN 'tim_khusus'
    WHEN 'men_on_street' THEN 'galangan'
    WHEN 'koordinasi' THEN 'galangan'
    ELSE 'bantuan_teknologi'
  END::source_type
$$;

ALTER TABLE public.intel_entries  ALTER COLUMN source TYPE source_type USING pg_temp.map_source(source);
ALTER TABLE public.movement_waypoints ALTER COLUMN source TYPE source_type USING pg_temp.map_source(source);

DROP TYPE source_type_old;

COMMIT;

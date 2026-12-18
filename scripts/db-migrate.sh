#!/usr/bin/env bash
# Terapkan migrasi yang belum jalan ke Supabase self-hosted (container supabase-db).
# Riwayat dicatat di supabase_migrations.schema_migrations, sama seperti Supabase CLI.
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${DB_CONTAINER:-supabase-db}"
sql() { docker exec -i "$DB" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

sql -c "set client_min_messages = warning;
        create schema if not exists supabase_migrations;
        create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);"
for f in supabase/migrations/*.sql; do
  base="$(basename "$f" .sql)"; version="${base%%_*}"; name="${base#*_}"
  if [ -n "$(sql -tAc "select 1 from supabase_migrations.schema_migrations where version = '$version'")" ]; then
    echo "lewati   $base"; continue
  fi
  sql -1 -f - -c "insert into supabase_migrations.schema_migrations (version, name) values ('$version', '$name')" < "$f"
  echo "terapkan $base"
done

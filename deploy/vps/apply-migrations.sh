#!/bin/sh
# Applies the app's database changes (supabase/migrations/*.sql) to the self-hosted database.
# Each file runs once; applied files are recorded in supabase_migrations.schema_migrations,
# the same table the Supabase CLI uses.
#
# Usage: sh deploy/vps/apply-migrations.sh            (run from the truong-thon folder)
set -eu

DB_CONTAINER="${DB_CONTAINER:-supabase-db}"
MIGRATIONS_DIR="${MIGRATIONS_DIR:-$(dirname "$0")/../../supabase/migrations}"

psql_db() {
  docker exec -i "$DB_CONTAINER" psql -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"
}

psql_db -c "create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key, name text, statements text[]);"

applied=0
for file in "$MIGRATIONS_DIR"/*.sql; do
  [ -f "$file" ] || continue
  base=$(basename "$file" .sql)
  version=${base%%_*}
  name=${base#*_}
  done_already=$(psql_db -tA -c "select 1 from supabase_migrations.schema_migrations where version = '$version'")
  if [ "$done_already" = "1" ]; then
    echo "skip  $base (already applied)"
    continue
  fi
  echo "apply $base"
  { echo "begin;"; cat "$file"; echo;
    echo "insert into supabase_migrations.schema_migrations (version, name) values ('$version', '$name');";
    echo "commit;"; } | psql_db
  applied=$((applied + 1))
done
echo "done: $applied new"

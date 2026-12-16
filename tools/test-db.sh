#!/usr/bin/env bash
# Tests the migrations on a throwaway Postgres database.
# Needs a running Postgres; set PGHOST/PGPORT/PGUSER as usual. The test database is dropped first.
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${TEST_DB:-truong_thon_test}"
dropdb --if-exists "$DB"
createdb "$DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/supabase-stub.sql
for file in supabase/migrations/*.sql; do
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$file"
done
for test in supabase/tests/*.test.sql; do
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$test"
done

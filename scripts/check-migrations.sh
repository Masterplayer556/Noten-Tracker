#!/usr/bin/env bash
# Prüft die Migrationen gegen ein LEERES Postgres (in GitHub Actions oder lokal).
# Aufruf: DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres scripts/check-migrations.sh
# Achtung: Niemals mit der Supabase-Datenbank ausführen!
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL fehlt (leere Test-Datenbank)}"
case "$DATABASE_URL" in
  *supabase.co*|*supabase.com*) echo "Abbruch: Das ist eine Supabase-Datenbank." >&2; exit 1 ;;
esac
cd "$(dirname "$0")/.."
run() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -X "$@"; }
run -f supabase/ci/stubs.sql
for f in supabase/migrations/*.sql; do echo "== $f"; run --single-transaction -f "$f"; done
run -f supabase/ci/checks.sql

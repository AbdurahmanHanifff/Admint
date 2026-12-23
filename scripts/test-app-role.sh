#!/bin/sh
# Creates the restricted login on a THROWAWAY, migrated database, so tests run with hosted permissions.
set -e
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='admint_app') THEN CREATE ROLE admint_app LOGIN PASSWORD 'ci-only'; END IF;
END \$\$;
SQL
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f db/deploy/supabase_app_role.sql

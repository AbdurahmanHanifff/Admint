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
# Re-running the grants script must not fail or widen privileges.
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f db/deploy/supabase_app_role.sql

psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 <<'SQL'
DO $$
BEGIN
  IF (SELECT rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls FROM pg_roles WHERE rolname='admint_app') THEN
    RAISE EXCEPTION 'admint_app must not be a superuser, role creator, database creator, or RLS bypass role';
  END IF;
  IF has_table_privilege('admint_app', 'users', 'DELETE')
     OR has_table_privilege('admint_app', 'campaigns', 'DELETE')
     OR has_table_privilege('admint_app', 'ad_views', 'DELETE')
     OR has_table_privilege('admint_app', 'campaign_reports', 'DELETE')
     OR has_table_privilege('admint_app', 'sessions', 'UPDATE') THEN
    RAISE EXCEPTION 'admint_app has unnecessary destructive privileges';
  END IF;
  IF NOT has_table_privilege('admint_app', 'wallets', 'DELETE')
     OR NOT has_table_privilege('admint_app', 'sessions', 'DELETE')
     OR NOT has_table_privilege('admint_app', 'wallet_challenges', 'DELETE')
     OR NOT has_table_privilege('admint_app', 'rate_limits', 'DELETE') THEN
    RAISE EXCEPTION 'admint_app is missing a required cleanup or unlink privilege';
  END IF;
  IF has_table_privilege('admint_app', 'point_ledger', 'UPDATE')
     OR has_table_privilege('admint_app', 'point_ledger', 'DELETE')
     OR has_table_privilege('admint_app', 'audit_events', 'UPDATE')
     OR has_table_privilege('admint_app', 'audit_events', 'DELETE') THEN
    RAISE EXCEPTION 'append-only tables must remain immutable to the app role';
  END IF;
END
$$;
SQL

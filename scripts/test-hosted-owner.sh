#!/bin/sh
# Hosted databases (Supabase) give you an owner that is not a superuser. This replays every
# migration and the role script as such an owner, on a scratch database.
# Needs DATABASE_URL for a superuser on a throwaway server.
set -e
base=${DATABASE_URL%/*}
host=${base#*@}
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q <<'SQL'
DROP DATABASE IF EXISTS admint_hosted;
DROP ROLE IF EXISTS hosted_owner;
CREATE ROLE hosted_owner LOGIN PASSWORD 'ci-only' NOSUPERUSER CREATEROLE CREATEDB REPLICATION BYPASSRLS;
CREATE DATABASE admint_hosted OWNER hosted_owner;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admint_app') THEN CREATE ROLE admint_app LOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
END
$$;
GRANT admint_app TO hosted_owner WITH ADMIN OPTION;
SQL
owner="postgres://hosted_owner:ci-only@$host/admint_hosted"
MIGRATION_DATABASE_URL="$owner" node scripts/migrate.mjs
psql "$owner" -v ON_ERROR_STOP=1 -q -f db/deploy/supabase_app_role.sql
echo 'Hosted-owner migration check passed.'

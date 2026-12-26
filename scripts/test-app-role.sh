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
# Simulate an accidental inherited role grant; schema hardening must remove membership, not merely set NOINHERIT.
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='admint_app_parent') THEN
    CREATE ROLE admint_app_parent NOLOGIN;
  END IF;
END
$$;
GRANT admint_app_parent TO admint_app;
SQL
# Schema hardening must preserve the active runtime's narrowly scoped table access.
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f db/migrations/008_harden_public_schema.sql
# Simulate a legacy role with broad UPDATE grants, then verify migration 007 safely tightens it.
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "GRANT UPDATE ON users, rate_limits, campaigns, ad_views, wallet_challenges, wallets, campaign_reports TO admint_app"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "GRANT UPDATE (created_at) ON users TO admint_app"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f db/migrations/007_column_level_update_grants.sql
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f db/migrations/008_harden_public_schema.sql
# Simulate a legacy role with broad user-table and sensitive-column reads before migration 009.
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "GRANT SELECT ON users TO admint_app"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "GRANT SELECT (recovery_hash, created_at) ON users TO admint_app"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f db/migrations/009_column_level_user_select.sql
# Simulate legacy broad INSERT permissions; migration 010 must remove them and restore the allowlist.
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "GRANT INSERT ON users, sessions, rate_limits, campaigns, ad_views, point_ledger, wallet_challenges, wallets, audit_events, campaign_reports TO admint_app"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "GRANT INSERT (created_at) ON users TO admint_app"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f db/migrations/010_column_level_insert_and_admin_guard.sql
# Simulate old direct credential UPDATE privileges; migration 011 must revoke them and grant scoped functions.
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "GRANT UPDATE (email, password_hash, recovery_hash, role, closed_at) ON users TO admint_app"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f db/migrations/011_secure_credential_mutations.sql
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f db/migrations/012_owner_only_admin_bootstrap.sql
# Replaying 011 restores its older account-closure function, so apply the newer one again.
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f db/migrations/016_delete_drafts.sql
# Verify that objects created after migration 008 do not regain browser/PUBLIC default ACLs.
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE public.admint_default_acl_test (id integer);
CREATE SEQUENCE public.admint_default_acl_sequence;
CREATE FUNCTION public.admint_default_acl_function() RETURNS integer LANGUAGE sql AS $$ SELECT 1 $$;
DO $$
BEGIN
  IF has_table_privilege('anon', 'public.admint_default_acl_test', 'SELECT')
     OR has_table_privilege('authenticated', 'public.admint_default_acl_test', 'SELECT')
     OR has_table_privilege('admint_app', 'public.admint_default_acl_test', 'SELECT') THEN
    RAISE EXCEPTION 'new public tables must not inherit browser or runtime grants';
  END IF;
  IF has_sequence_privilege('anon', 'public.admint_default_acl_sequence', 'USAGE')
     OR has_sequence_privilege('authenticated', 'public.admint_default_acl_sequence', 'USAGE')
     OR has_sequence_privilege('admint_app', 'public.admint_default_acl_sequence', 'USAGE') THEN
    RAISE EXCEPTION 'new public sequences must not inherit browser or runtime grants';
  END IF;
  IF has_function_privilege('anon', 'public.admint_default_acl_function()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.admint_default_acl_function()', 'EXECUTE')
     OR has_function_privilege('admint_app', 'public.admint_default_acl_function()', 'EXECUTE') THEN
    RAISE EXCEPTION 'new public functions must not inherit PUBLIC/browser/runtime execution grants';
  END IF;
END
$$;
DROP FUNCTION public.admint_default_acl_function();
DROP SEQUENCE public.admint_default_acl_sequence;
DROP TABLE public.admint_default_acl_test;
SQL
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 <<'SQL'
BEGIN;
SET LOCAL ROLE admint_app;
DO $test$
DECLARE
  blocked boolean := false;
BEGIN
  BEGIN
    INSERT INTO public.users (email, password_hash, role)
    VALUES ('admin-insert-guard@example.test', '00:00', 'admin');
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'Administrator accounts must be provisioned through the first-admin setup flow.' THEN
      blocked := true;
    ELSE
      RAISE;
    END IF;
  END;
  IF NOT blocked THEN
    RAISE EXCEPTION 'runtime role unexpectedly inserted an administrator account';
  END IF;
END
$test$;
ROLLBACK;
SQL
# Re-running the grants script must remain idempotent and preserve column-level rights.
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f db/deploy/supabase_app_role.sql

psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 <<'SQL'
DO $$
BEGIN
  IF (SELECT rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls OR rolinherit OR NOT rolcanlogin FROM pg_roles WHERE rolname='admint_app') THEN
    RAISE EXCEPTION 'admint_app must be non-privileged, NOINHERIT and unable to bypass row-level security';
  END IF;
  IF has_schema_privilege('admint_app', 'public', 'CREATE')
     OR has_schema_privilege('anon', 'public', 'CREATE')
     OR has_schema_privilege('authenticated', 'public', 'CREATE') THEN
    RAISE EXCEPTION 'runtime and browser roles must not be able to create public-schema objects';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_auth_members
    WHERE member = (SELECT oid FROM pg_roles WHERE rolname='admint_app')
  ) THEN
    RAISE EXCEPTION 'admint_app must not inherit privileges through role membership';
  END IF;
  IF has_table_privilege('anon', 'users', 'SELECT')
     OR has_table_privilege('authenticated', 'users', 'SELECT')
     OR has_table_privilege('anon', 'campaigns', 'SELECT')
     OR has_table_privilege('authenticated', 'campaigns', 'SELECT') THEN
    RAISE EXCEPTION 'browser-facing Supabase roles must not access application tables directly';
  END IF;
  IF has_table_privilege('admint_app', 'users', 'INSERT')
     OR has_table_privilege('admint_app', 'sessions', 'INSERT')
     OR has_table_privilege('admint_app', 'campaigns', 'INSERT')
     OR has_table_privilege('admint_app', 'ad_views', 'INSERT')
     OR has_table_privilege('admint_app', 'point_ledger', 'INSERT')
     OR has_table_privilege('admint_app', 'wallet_challenges', 'INSERT')
     OR has_table_privilege('admint_app', 'wallets', 'INSERT')
     OR has_table_privilege('admint_app', 'audit_events', 'INSERT')
     OR has_table_privilege('admint_app', 'campaign_reports', 'INSERT')
     OR has_column_privilege('admint_app', 'users', 'created_at', 'INSERT')
     OR has_column_privilege('admint_app', 'campaigns', 'created_at', 'INSERT')
     OR NOT has_column_privilege('admint_app', 'users', 'email', 'INSERT')
     OR NOT has_column_privilege('admint_app', 'users', 'password_hash', 'INSERT')
     OR NOT has_column_privilege('admint_app', 'users', 'role', 'INSERT')
     OR NOT has_column_privilege('admint_app', 'campaigns', 'owner_id', 'INSERT')
     OR NOT has_column_privilege('admint_app', 'point_ledger', 'points', 'INSERT') THEN
    RAISE EXCEPTION 'runtime INSERT privileges must be column-scoped to application fields';
  END IF;
  IF has_table_privilege('admint_app', 'users', 'SELECT')
     OR has_column_privilege('admint_app', 'users', 'recovery_hash', 'SELECT')
     OR has_column_privilege('admint_app', 'users', 'created_at', 'SELECT')
     OR NOT has_column_privilege('admint_app', 'users', 'id', 'SELECT')
     OR NOT has_column_privilege('admint_app', 'users', 'email', 'SELECT')
     OR NOT has_column_privilege('admint_app', 'users', 'role', 'SELECT')
     OR NOT has_column_privilege('admint_app', 'users', 'password_hash', 'SELECT')
     OR NOT has_column_privilege('admint_app', 'users', 'closed_at', 'SELECT') THEN
    RAISE EXCEPTION 'app role user reads must be restricted to the required column allowlist';
  END IF;
  IF NOT has_function_privilege('admint_app', 'public.set_user_recovery_hash(uuid,text)', 'EXECUTE')
     OR NOT has_function_privilege('admint_app', 'public.set_user_password_if_current(uuid,text,text)', 'EXECUTE')
     OR NOT has_function_privilege('admint_app', 'public.consume_user_recovery_code(text,text,text)', 'EXECUTE')
     OR NOT has_function_privilege('admint_app', 'public.close_user_account(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('admint_app', 'public.lock_active_user(uuid,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.lock_active_user(uuid,text)', 'EXECUTE')
     OR NOT has_function_privilege('admint_app', 'public.confirm_email(text)', 'EXECUTE')
     OR NOT has_function_privilege('admint_app', 'public.reset_password_with_token(text,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.reset_password_with_token(text,text)', 'EXECUTE')
     OR has_column_privilege('admint_app', 'users', 'email_verified_at', 'UPDATE')
     OR has_table_privilege('anon', 'email_tokens', 'SELECT')
     OR has_table_privilege('admint_app', 'email_tokens', 'SELECT')
     OR has_column_privilege('admint_app', 'email_tokens', 'token_hash', 'SELECT')
     OR NOT has_column_privilege('admint_app', 'email_tokens', 'user_id', 'SELECT')
     OR NOT has_column_privilege('admint_app', 'email_tokens', 'purpose', 'SELECT')
     OR NOT has_column_privilege('admint_app', 'email_tokens', 'expires_at', 'SELECT')
     OR NOT has_table_privilege('admint_app', 'email_tokens', 'DELETE')
     OR to_regprocedure('public.claim_first_admin(uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'app role is missing scoped credential/function privileges, or the removed admin function is back';
  END IF;
  IF has_function_privilege('anon', 'public.set_user_recovery_hash(uuid,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.set_user_recovery_hash(uuid,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.close_user_account(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.close_user_account(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'browser-facing roles must not execute privileged account functions';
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
  IF has_table_privilege('admint_app', 'users', 'UPDATE')
     OR has_table_privilege('admint_app', 'rate_limits', 'UPDATE')
     OR has_table_privilege('admint_app', 'campaigns', 'UPDATE')
     OR has_table_privilege('admint_app', 'ad_views', 'UPDATE')
     OR has_table_privilege('admint_app', 'wallet_challenges', 'UPDATE')
     OR has_table_privilege('admint_app', 'wallets', 'UPDATE')
     OR has_table_privilege('admint_app', 'campaign_reports', 'UPDATE') THEN
    RAISE EXCEPTION 'application updates must be granted at column scope, not whole-table scope';
  END IF;
  IF has_table_privilege('admint_app', 'users', 'UPDATE')
     OR has_column_privilege('admint_app', 'users', 'password_hash', 'UPDATE')
     OR has_column_privilege('admint_app', 'users', 'recovery_hash', 'UPDATE')
     OR has_column_privilege('admint_app', 'users', 'email', 'UPDATE')
     OR has_column_privilege('admint_app', 'users', 'closed_at', 'UPDATE')
     OR has_column_privilege('admint_app', 'users', 'role', 'UPDATE')
     OR NOT has_column_privilege('admint_app', 'campaigns', 'status', 'UPDATE')
     OR NOT has_column_privilege('admint_app', 'campaigns', 'views_used', 'UPDATE')
     OR NOT has_column_privilege('admint_app', 'ad_views', 'completed_at', 'UPDATE')
     OR NOT has_column_privilege('admint_app', 'wallet_challenges', 'consumed_at', 'UPDATE')
     OR NOT has_column_privilege('admint_app', 'wallets', 'verified_at', 'UPDATE')
     OR NOT has_column_privilege('admint_app', 'campaign_reports', 'reason', 'UPDATE')
     OR has_column_privilege('admint_app', 'users', 'created_at', 'UPDATE')
     OR has_column_privilege('admint_app', 'campaigns', 'owner_id', 'UPDATE')
     OR has_column_privilege('admint_app', 'ad_views', 'campaign_id', 'UPDATE')
     OR has_column_privilege('admint_app', 'wallets', 'address', 'UPDATE')
     OR has_column_privilege('admint_app', 'wallet_challenges', 'message', 'UPDATE')
     OR has_column_privilege('admint_app', 'rate_limits', 'key', 'UPDATE')
     OR has_column_privilege('admint_app', 'campaign_reports', 'user_id', 'UPDATE') THEN
    RAISE EXCEPTION 'app role column-level update grants are missing or too broad';
  END IF;
END
$$;
SQL
# The money ledger is written only by the database itself.
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 <<'SQL'
DO $$
BEGIN
  IF has_table_privilege('admint_app', 'money_entries', 'INSERT')
     OR has_any_column_privilege('admint_app', 'money_entries', 'INSERT')
     OR has_any_column_privilege('admint_app', 'money_entries', 'UPDATE')
     OR has_table_privilege('admint_app', 'money_entries', 'DELETE')
     OR has_table_privilege('admint_app', 'sponsor_payments', 'DELETE')
     OR has_column_privilege('admint_app', 'sponsor_payments', 'amount_gyd', 'UPDATE')
     OR has_column_privilege('admint_app', 'sponsor_payments', 'status', 'INSERT')
     OR has_table_privilege('anon', 'sponsor_payments', 'SELECT') THEN
    RAISE EXCEPTION 'payment records have more access than intended';
  END IF;
END
$$;
SQL

-- Least-privilege login for a hosted deployment. Create the role first:
--   CREATE ROLE admint_app LOGIN PASSWORD '<generated>';
GRANT USAGE ON SCHEMA public TO admint_app;
-- The browser-facing Supabase roles and PUBLIC must never gain direct DDL or table access.
REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated, admint_app;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated, admint_app;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated, admint_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated, admint_app;
-- Hosted owners are not superusers and may not name the SUPERUSER attribute, so check it instead.
DO $$
BEGIN
  IF (SELECT rolsuper FROM pg_roles WHERE rolname = 'admint_app') THEN
    RAISE EXCEPTION 'admint_app must not be a superuser';
  END IF;
END
$$;
ALTER ROLE admint_app LOGIN NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT;
-- Reset any previous broad grants before applying the documented application permissions.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM admint_app;
DO $$
DECLARE
  column_grant record;
  inherited_role record;
  user_select_column record;
  email_token_select_column record;
  insert_column record;
BEGIN
  FOR inherited_role IN
    SELECT parent.rolname
    FROM pg_auth_members membership
    JOIN pg_roles parent ON parent.oid = membership.roleid
    WHERE membership.member = (SELECT oid FROM pg_roles WHERE rolname = 'admint_app')
  LOOP
    EXECUTE format('REVOKE %I FROM admint_app', inherited_role.rolname);
  END LOOP;

  EXECUTE 'REVOKE SELECT ON public.users FROM admint_app';
  EXECUTE 'REVOKE SELECT ON public.email_tokens FROM admint_app';
  FOR email_token_select_column IN
    SELECT attname
    FROM pg_attribute
    WHERE attrelid = 'public.email_tokens'::regclass
      AND attnum > 0
      AND NOT attisdropped
  LOOP
    EXECUTE format('REVOKE SELECT (%I) ON public.email_tokens FROM admint_app', email_token_select_column.attname);
  END LOOP;
  FOR user_select_column IN
    SELECT attname
    FROM pg_attribute
    WHERE attrelid = 'public.users'::regclass
      AND attnum > 0
      AND NOT attisdropped
  LOOP
    EXECUTE format('REVOKE SELECT (%I) ON public.users FROM admint_app', user_select_column.attname);
  END LOOP;

  FOR insert_column IN
    SELECT c.relname, a.attname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE n.nspname = 'public'
      AND c.relname = ANY (ARRAY['users','sessions','rate_limits','campaigns','ad_views','point_ledger','wallet_challenges','wallets','audit_events','campaign_reports','email_tokens'])
      AND a.attnum > 0
      AND NOT a.attisdropped
  LOOP
    EXECUTE format('REVOKE INSERT (%I) ON public.%I FROM admint_app', insert_column.attname, insert_column.relname);
  END LOOP;

  FOR column_grant IN
    SELECT c.relname, a.attname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE n.nspname = 'public'
      AND c.relname = ANY (ARRAY['users','rate_limits','campaigns','ad_views','wallet_challenges','wallets','campaign_reports'])
      AND a.attnum > 0
      AND NOT a.attisdropped
  LOOP
    EXECUTE format('REVOKE UPDATE (%I) ON public.%I FROM admint_app', column_grant.attname, column_grant.relname);
  END LOOP;
END
$$;

GRANT INSERT (email, password_hash, role) ON users TO admint_app;
GRANT SELECT (id, email, role, password_hash, closed_at) ON users TO admint_app;
DROP POLICY IF EXISTS app_access ON users;
CREATE POLICY app_access ON users TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT, DELETE ON sessions TO admint_app;
GRANT INSERT (token_hash, user_id, expires_at) ON sessions TO admint_app;
DROP POLICY IF EXISTS app_access ON sessions;
CREATE POLICY app_access ON sessions TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT, DELETE ON rate_limits TO admint_app;
GRANT INSERT (key, hits, window_start) ON rate_limits TO admint_app;
GRANT UPDATE (hits, window_start) ON rate_limits TO admint_app;
DROP POLICY IF EXISTS app_access ON rate_limits;
CREATE POLICY app_access ON rate_limits TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT ON campaigns TO admint_app;
GRANT INSERT (name, message, link, duration_seconds, reward_points, view_limit, owner_id) ON campaigns TO admint_app;
GRANT UPDATE (name, message, link, duration_seconds, reward_points, view_limit, views_used, status, approved_at, review_note, revision, submitted_at) ON campaigns TO admint_app;
DROP POLICY IF EXISTS app_access ON campaigns;
CREATE POLICY app_access ON campaigns TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT ON ad_views TO admint_app;
GRANT INSERT (user_id, campaign_id) ON ad_views TO admint_app;
GRANT UPDATE (started_at, completed_at) ON ad_views TO admint_app;
DROP POLICY IF EXISTS app_access ON ad_views;
CREATE POLICY app_access ON ad_views TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT ON point_ledger TO admint_app;
GRANT INSERT (user_id, view_id, points) ON point_ledger TO admint_app;
DROP POLICY IF EXISTS app_access ON point_ledger;
CREATE POLICY app_access ON point_ledger TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT, DELETE ON wallet_challenges TO admint_app;
GRANT INSERT (user_id, address, chain_id, message, expires_at) ON wallet_challenges TO admint_app;
GRANT UPDATE (consumed_at) ON wallet_challenges TO admint_app;
DROP POLICY IF EXISTS app_access ON wallet_challenges;
CREATE POLICY app_access ON wallet_challenges TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT, DELETE ON wallets TO admint_app;
GRANT INSERT (user_id, address, chain_id) ON wallets TO admint_app;
GRANT UPDATE (chain_id, verified_at) ON wallets TO admint_app;
DROP POLICY IF EXISTS app_access ON wallets;
CREATE POLICY app_access ON wallets TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT ON audit_events TO admint_app;
GRANT INSERT (actor_id, action, target_id) ON audit_events TO admint_app;
DROP POLICY IF EXISTS app_access ON audit_events;
CREATE POLICY app_access ON audit_events TO admint_app USING (true) WITH CHECK (true);

REVOKE EXECUTE ON FUNCTION reject_mutation() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_user_recovery_hash(uuid, text) TO admint_app;
GRANT EXECUTE ON FUNCTION public.set_user_password_if_current(uuid, text, text) TO admint_app;
GRANT EXECUTE ON FUNCTION public.consume_user_recovery_code(text, text, text) TO admint_app;
GRANT EXECUTE ON FUNCTION public.close_user_account(uuid) TO admint_app;
GRANT EXECUTE ON FUNCTION public.lock_active_user(uuid, text) TO admint_app;
REVOKE ALL ON campaign_reports FROM anon, authenticated;
GRANT SELECT ON campaign_reports TO admint_app;
GRANT INSERT (campaign_id, user_id, reason) ON campaign_reports TO admint_app;
GRANT UPDATE (reason) ON campaign_reports TO admint_app;
DROP POLICY IF EXISTS app_access ON campaign_reports;
CREATE POLICY app_access ON campaign_reports TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT (email_verified_at) ON users TO admint_app;
GRANT DELETE ON email_tokens TO admint_app;
GRANT SELECT (user_id, purpose, expires_at) ON email_tokens TO admint_app;
GRANT INSERT (token_hash, user_id, purpose, expires_at) ON email_tokens TO admint_app;
DROP POLICY IF EXISTS app_access ON email_tokens;
CREATE POLICY app_access ON email_tokens TO admint_app USING (true) WITH CHECK (true);
REVOKE ALL ON email_tokens FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_email(text) TO admint_app;
GRANT EXECUTE ON FUNCTION public.reset_password_with_token(text, text) TO admint_app;

GRANT SELECT ON sponsor_payments, money_entries TO admint_app;
GRANT INSERT (owner_id, amount_gyd, reference) ON sponsor_payments TO admint_app;
GRANT UPDATE (status, note, decided_at, decided_by) ON sponsor_payments TO admint_app;
DROP POLICY IF EXISTS app_access ON sponsor_payments;
CREATE POLICY app_access ON sponsor_payments TO admint_app USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS app_access ON money_entries;
CREATE POLICY app_access ON money_entries TO admint_app USING (true) WITH CHECK (true);

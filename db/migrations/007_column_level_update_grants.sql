-- Narrow the hosted application's UPDATE rights to columns its request handlers actually change.
-- Apply this to an existing role as well as fresh installations (the deployment grant script
-- repeats the same grants after role creation, so setup remains idempotent).
DO $$
DECLARE
  column_grant record;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admint_app') THEN
    -- Remove both table-wide and any legacy per-column UPDATE grants before rebuilding the allowlist.
    EXECUTE 'REVOKE UPDATE ON users, rate_limits, campaigns, ad_views, wallet_challenges, wallets, campaign_reports FROM admint_app';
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

    EXECUTE 'GRANT UPDATE (email, password_hash, recovery_hash, role, closed_at) ON users TO admint_app';
    EXECUTE 'GRANT UPDATE (hits, window_start) ON rate_limits TO admint_app';
    EXECUTE 'GRANT UPDATE (name, message, link, duration_seconds, reward_points, view_limit, views_used, status, approved_at, review_note, revision, submitted_at) ON campaigns TO admint_app';
    EXECUTE 'GRANT UPDATE (started_at, completed_at) ON ad_views TO admint_app';
    EXECUTE 'GRANT UPDATE (consumed_at) ON wallet_challenges TO admint_app';
    EXECUTE 'GRANT UPDATE (chain_id, verified_at) ON wallets TO admint_app';
    EXECUTE 'GRANT UPDATE (reason) ON campaign_reports TO admint_app';
  END IF;
END
$$;

-- Narrow the hosted application's UPDATE rights to columns its request handlers actually change.
-- Apply this to an existing role as well as fresh installations (the deployment grant script
-- repeats the same grants after role creation, so setup remains idempotent).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admint_app') THEN
    EXECUTE 'REVOKE UPDATE ON users, rate_limits, campaigns, ad_views, wallet_challenges, wallets, campaign_reports FROM admint_app';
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

-- Remove write privileges the application does not need and index bounded cleanup scans.
-- The migration must also run on a fresh CI database before the app role is created.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admint_app') THEN
    EXECUTE 'REVOKE UPDATE ON public.sessions FROM admint_app';
    EXECUTE 'REVOKE DELETE ON public.users, public.campaigns, public.ad_views, public.campaign_reports FROM admint_app';
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS rate_limits_window_start_idx ON rate_limits (window_start);
CREATE INDEX IF NOT EXISTS wallet_challenges_expiry_idx ON wallet_challenges (expires_at);

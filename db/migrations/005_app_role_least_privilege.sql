-- Remove write privileges the application does not need and index bounded cleanup scans.
REVOKE UPDATE ON sessions FROM admint_app;
REVOKE DELETE ON users, campaigns, ad_views, campaign_reports FROM admint_app;

CREATE INDEX IF NOT EXISTS rate_limits_window_start_idx ON rate_limits (window_start);
CREATE INDEX IF NOT EXISTS wallet_challenges_expiry_idx ON wallet_challenges (expires_at);

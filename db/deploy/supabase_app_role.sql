-- Least-privilege login for a hosted deployment. Create the role first:
--   CREATE ROLE admint_app LOGIN PASSWORD '<generated>';
GRANT USAGE ON SCHEMA public TO admint_app;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
-- Reset any previous broad grants before applying the documented application permissions.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM admint_app;

GRANT SELECT, INSERT, UPDATE ON users TO admint_app;
DROP POLICY IF EXISTS app_access ON users;
CREATE POLICY app_access ON users TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, DELETE ON sessions TO admint_app;
DROP POLICY IF EXISTS app_access ON sessions;
CREATE POLICY app_access ON sessions TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON rate_limits TO admint_app;
DROP POLICY IF EXISTS app_access ON rate_limits;
CREATE POLICY app_access ON rate_limits TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON campaigns TO admint_app;
DROP POLICY IF EXISTS app_access ON campaigns;
CREATE POLICY app_access ON campaigns TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON ad_views TO admint_app;
DROP POLICY IF EXISTS app_access ON ad_views;
CREATE POLICY app_access ON ad_views TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT, INSERT ON point_ledger TO admint_app;
DROP POLICY IF EXISTS app_access ON point_ledger;
CREATE POLICY app_access ON point_ledger TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON wallet_challenges TO admint_app;
DROP POLICY IF EXISTS app_access ON wallet_challenges;
CREATE POLICY app_access ON wallet_challenges TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON wallets TO admint_app;
DROP POLICY IF EXISTS app_access ON wallets;
CREATE POLICY app_access ON wallets TO admint_app USING (true) WITH CHECK (true);

GRANT SELECT, INSERT ON audit_events TO admint_app;
DROP POLICY IF EXISTS app_access ON audit_events;
CREATE POLICY app_access ON audit_events TO admint_app USING (true) WITH CHECK (true);

REVOKE EXECUTE ON FUNCTION reject_mutation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON campaign_reports FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON campaign_reports TO admint_app;
DROP POLICY IF EXISTS app_access ON campaign_reports;
CREATE POLICY app_access ON campaign_reports TO admint_app USING (true) WITH CHECK (true);

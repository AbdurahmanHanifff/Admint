-- Only allow the runtime role to insert the columns used by normal application flows.
-- IDs/timestamps remain database-generated; privileged role assignment is an UPDATE-only operation.
DO $admint$
DECLARE
  insert_column record;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admint_app') THEN
    EXECUTE 'REVOKE INSERT ON public.users, public.sessions, public.rate_limits, public.campaigns, public.ad_views, public.point_ledger, public.wallet_challenges, public.wallets, public.audit_events, public.campaign_reports FROM admint_app';
    FOR insert_column IN
      SELECT c.relname, a.attname
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      JOIN pg_attribute a ON a.attrelid = c.oid
      WHERE n.nspname = 'public'
        AND c.relname = ANY (ARRAY['users','sessions','rate_limits','campaigns','ad_views','point_ledger','wallet_challenges','wallets','audit_events','campaign_reports'])
        AND a.attnum > 0
        AND NOT a.attisdropped
    LOOP
      EXECUTE format('REVOKE INSERT (%I) ON public.%I FROM admint_app', insert_column.attname, insert_column.relname);
    END LOOP;

    EXECUTE 'GRANT INSERT (email, password_hash, role) ON public.users TO admint_app';
    EXECUTE 'GRANT INSERT (token_hash, user_id, expires_at) ON public.sessions TO admint_app';
    EXECUTE 'GRANT INSERT (key, hits, window_start) ON public.rate_limits TO admint_app';
    EXECUTE 'GRANT INSERT (name, message, link, duration_seconds, reward_points, view_limit, owner_id) ON public.campaigns TO admint_app';
    EXECUTE 'GRANT INSERT (user_id, campaign_id) ON public.ad_views TO admint_app';
    EXECUTE 'GRANT INSERT (user_id, view_id, points) ON public.point_ledger TO admint_app';
    EXECUTE 'GRANT INSERT (user_id, address, chain_id, message, expires_at) ON public.wallet_challenges TO admint_app';
    EXECUTE 'GRANT INSERT (user_id, address, chain_id) ON public.wallets TO admint_app';
    EXECUTE 'GRANT INSERT (actor_id, action, target_id) ON public.audit_events TO admint_app';
    EXECUTE 'GRANT INSERT (campaign_id, user_id, reason) ON public.campaign_reports TO admint_app';
  END IF;
END
$admint$;

-- Admin accounts are created by promoting an existing account through the audited
-- first-admin flow, never by a public signup INSERT.
CREATE OR REPLACE FUNCTION public.reject_admin_account_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $admint$
BEGIN
  IF NEW.role = 'admin' THEN
    RAISE EXCEPTION 'Administrator accounts must be provisioned through the first-admin setup flow.';
  END IF;
  RETURN NEW;
END
$admint$;

REVOKE ALL ON FUNCTION public.reject_admin_account_insert() FROM PUBLIC;
DROP TRIGGER IF EXISTS users_reject_admin_insert ON public.users;
CREATE TRIGGER users_reject_admin_insert
  BEFORE INSERT ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.reject_admin_account_insert();

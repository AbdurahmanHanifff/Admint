-- Encapsulate credential mutations in tightly scoped SECURITY DEFINER functions.
-- This keeps recovery-code hashes unreadable and prevents the runtime role from directly
-- replacing password/recovery hashes or rewriting account identity/closure fields.
CREATE OR REPLACE FUNCTION public.set_user_recovery_hash(p_user_id uuid, p_recovery_hash text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $admint$
BEGIN
  UPDATE public.users
  SET recovery_hash = p_recovery_hash
  WHERE id = p_user_id AND closed_at IS NULL;
  RETURN FOUND;
END
$admint$;

CREATE OR REPLACE FUNCTION public.set_user_password_if_current(
  p_user_id uuid,
  p_current_hash text,
  p_new_hash text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $admint$
BEGIN
  UPDATE public.users
  SET password_hash = p_new_hash
  WHERE id = p_user_id
    AND password_hash = p_current_hash
    AND closed_at IS NULL;
  RETURN FOUND;
END
$admint$;

CREATE OR REPLACE FUNCTION public.consume_user_recovery_code(
  p_email text,
  p_recovery_hash text,
  p_new_password_hash text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $admint$
DECLARE
  recovered_user_id uuid;
BEGIN
  UPDATE public.users
  SET password_hash = p_new_password_hash, recovery_hash = NULL
  WHERE email = p_email
    AND recovery_hash = p_recovery_hash
    AND closed_at IS NULL
  RETURNING id INTO recovered_user_id;
  RETURN recovered_user_id;
END
$admint$;

CREATE OR REPLACE FUNCTION public.claim_first_admin(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $admint$
DECLARE
  promoted_user_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(727002);
  IF EXISTS (SELECT 1 FROM public.users WHERE role = 'admin' AND closed_at IS NULL) THEN
    RETURN false;
  END IF;

  UPDATE public.users
  SET role = 'admin'
  WHERE id = p_user_id AND closed_at IS NULL
  RETURNING id INTO promoted_user_id;

  IF promoted_user_id IS NULL THEN
    RETURN false;
  END IF;

  INSERT INTO public.audit_events (actor_id, action)
  VALUES (promoted_user_id, 'admin.claim');
  RETURN true;
END
$admint$;

CREATE OR REPLACE FUNCTION public.close_user_account(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $admint$
DECLARE
  closing_role text;
BEGIN
  -- Serialize account closure with first-admin setup and other admin closures.
  PERFORM pg_advisory_xact_lock(727002);

  SELECT role INTO closing_role
  FROM public.users
  WHERE id = p_user_id AND closed_at IS NULL
  FOR UPDATE;

  IF closing_role IS NULL THEN
    RETURN false;
  END IF;

  IF closing_role = 'admin'
     AND NOT EXISTS (
       SELECT 1 FROM public.users
       WHERE role = 'admin' AND closed_at IS NULL AND id <> p_user_id
     ) THEN
    RETURN false;
  END IF;

  INSERT INTO public.audit_events (actor_id, action)
  VALUES (p_user_id, 'account.close');

  UPDATE public.users
  SET email = 'closed-' || id || '@invalid',
      password_hash = '00:00',
      recovery_hash = NULL,
      closed_at = now()
  WHERE id = p_user_id;

  DELETE FROM public.sessions WHERE user_id = p_user_id;
  DELETE FROM public.wallets WHERE user_id = p_user_id;
  DELETE FROM public.wallet_challenges WHERE user_id = p_user_id;
  UPDATE public.campaigns
  SET status = 'rejected', review_note = 'Account closed'
  WHERE owner_id = p_user_id AND status <> 'rejected';

  RETURN true;
END
$admint$;

REVOKE ALL ON FUNCTION public.set_user_recovery_hash(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_user_password_if_current(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.consume_user_recovery_code(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.close_user_account(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_first_admin(uuid) FROM PUBLIC;

DO $admint$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admint_app') THEN
    EXECUTE 'REVOKE UPDATE ON public.users FROM admint_app';
    FOR column_grant IN
      SELECT attname FROM pg_attribute
      WHERE attrelid = 'public.users'::regclass AND attnum > 0 AND NOT attisdropped
    LOOP
      EXECUTE format('REVOKE UPDATE (%I) ON public.users FROM admint_app', column_grant.attname);
    END LOOP;
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.set_user_recovery_hash(uuid, text) TO admint_app';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.set_user_password_if_current(uuid, text, text) TO admint_app';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.consume_user_recovery_code(text, text, text) TO admint_app';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.close_user_account(uuid) TO admint_app';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.claim_first_admin(uuid) TO admint_app';
  END IF;
END
$admint$;

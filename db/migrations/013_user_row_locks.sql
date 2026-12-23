-- SELECT ... FOR SHARE/UPDATE on users needs UPDATE rights, which the runtime role must not have.
-- This function takes the share lock on its behalf, and only confirms the account is still usable.
CREATE OR REPLACE FUNCTION public.lock_active_user(p_user_id uuid, p_password_hash text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $admint$
BEGIN
  PERFORM 1 FROM public.users
  WHERE id = p_user_id AND closed_at IS NULL
    AND (p_password_hash IS NULL OR password_hash = p_password_hash)
  FOR SHARE;
  RETURN FOUND;
END
$admint$;

REVOKE ALL ON FUNCTION public.lock_active_user(uuid, text) FROM PUBLIC;
DO $admint$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admint_app') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.lock_active_user(uuid, text) TO admint_app';
  END IF;
END
$admint$;

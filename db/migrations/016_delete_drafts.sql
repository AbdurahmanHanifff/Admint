-- "Deleted" hides a campaign. The row stays because views, reports and audit events point at it.
ALTER TABLE public.campaigns DROP CONSTRAINT campaigns_status_check;
ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_status_check
  CHECK (status IN ('draft','review','approved','paused','rejected','deleted'));

-- Closing an account must not turn deleted campaigns back into rejected ones.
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
  WHERE owner_id = p_user_id AND status NOT IN ('rejected','deleted');

  RETURN true;
END
$admint$;

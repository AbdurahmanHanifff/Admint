ALTER TABLE users ADD COLUMN email_verified_at timestamptz;

CREATE TABLE email_tokens (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('verify','reset')),
  expires_at timestamptz NOT NULL
);
CREATE INDEX email_tokens_user_idx ON email_tokens (user_id);
CREATE INDEX email_tokens_expiry_idx ON email_tokens (expires_at);
ALTER TABLE email_tokens ENABLE ROW LEVEL SECURITY;

-- The runtime role cannot write users directly. These consume a token and change only what it allows.
CREATE OR REPLACE FUNCTION public.confirm_email(p_token_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $admint$
DECLARE
  target uuid;
BEGIN
  DELETE FROM public.email_tokens
  WHERE token_hash = p_token_hash AND purpose = 'verify' AND expires_at > now()
  RETURNING user_id INTO target;
  UPDATE public.users SET email_verified_at = coalesce(email_verified_at, now())
  WHERE id = target AND closed_at IS NULL;
  RETURN FOUND;
END
$admint$;

CREATE OR REPLACE FUNCTION public.reset_password_with_token(p_token_hash text, p_new_password_hash text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $admint$
DECLARE
  target uuid;
  changed uuid;
BEGIN
  DELETE FROM public.email_tokens
  WHERE token_hash = p_token_hash AND purpose = 'reset' AND expires_at > now()
  RETURNING user_id INTO target;
  -- Using the link also proves the address is theirs.
  UPDATE public.users
  SET password_hash = p_new_password_hash, recovery_hash = NULL,
      email_verified_at = coalesce(email_verified_at, now())
  WHERE id = target AND closed_at IS NULL
  RETURNING id INTO changed;
  IF changed IS NOT NULL THEN
    DELETE FROM public.email_tokens WHERE user_id = changed AND purpose = 'reset';
  END IF;
  RETURN changed;
END
$admint$;

REVOKE ALL ON FUNCTION public.confirm_email(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reset_password_with_token(text, text) FROM PUBLIC;

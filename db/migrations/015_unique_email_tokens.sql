-- Keep at most one current link per account and purpose, even if a future code path
-- accidentally bypasses the application-level advisory lock.
WITH ranked AS (
  SELECT ctid,
         row_number() OVER (
           PARTITION BY user_id, purpose
           ORDER BY expires_at DESC, token_hash DESC
         ) AS position
  FROM public.email_tokens
)
DELETE FROM public.email_tokens AS tokens
USING ranked
WHERE tokens.ctid = ranked.ctid
  AND ranked.position > 1;

CREATE UNIQUE INDEX email_tokens_user_purpose_uidx
  ON public.email_tokens (user_id, purpose);

-- Apply the sensitive-column restriction during migration as well as in the repeatable
-- deployment role script, so existing hosted roles lose access immediately.
DO $admint$
DECLARE
  token_column record;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admint_app') THEN
    EXECUTE 'REVOKE SELECT ON public.email_tokens FROM admint_app';
    FOR token_column IN
      SELECT attname
      FROM pg_attribute
      WHERE attrelid = 'public.email_tokens'::regclass
        AND attnum > 0
        AND NOT attisdropped
    LOOP
      EXECUTE format('REVOKE SELECT (%I) ON public.email_tokens FROM admint_app', token_column.attname);
    END LOOP;
    EXECUTE 'GRANT DELETE ON public.email_tokens TO admint_app';
    EXECUTE 'GRANT SELECT (user_id, purpose, expires_at) ON public.email_tokens TO admint_app';
  END IF;
END
$admint$;

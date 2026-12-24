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

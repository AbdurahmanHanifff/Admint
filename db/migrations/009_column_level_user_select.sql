-- The runtime needs a small user-column allowlist; recovery hashes and unused metadata
-- must never be readable by the hosted application role.
DO $$
DECLARE
  user_column record;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admint_app') THEN
    EXECUTE 'REVOKE SELECT ON public.users FROM admint_app';
    FOR user_column IN
      SELECT attname
      FROM pg_attribute
      WHERE attrelid = 'public.users'::regclass
        AND attnum > 0
        AND NOT attisdropped
    LOOP
      EXECUTE format('REVOKE SELECT (%I) ON public.users FROM admint_app', user_column.attname);
    END LOOP;
    EXECUTE 'GRANT SELECT (id, email, role, password_hash, closed_at) ON public.users TO admint_app';
  END IF;
END
$$;

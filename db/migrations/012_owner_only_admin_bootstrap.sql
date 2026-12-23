-- The first administrator is provisioned only through the owner-credential setup script.
-- Remove the transitional database function from migration 011 and ensure the runtime
-- login cannot directly alter any user column, including the role.
DROP FUNCTION IF EXISTS public.claim_first_admin(uuid);

DO $admint$
DECLARE
  user_column record;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admint_app') THEN
    EXECUTE 'REVOKE UPDATE ON public.users FROM admint_app';
    FOR user_column IN
      SELECT attname
      FROM pg_attribute
      WHERE attrelid = 'public.users'::regclass
        AND attnum > 0
        AND NOT attisdropped
    LOOP
      EXECUTE format('REVOKE UPDATE (%I) ON public.users FROM admint_app', user_column.attname);
    END LOOP;
  END IF;
END
$admint$;

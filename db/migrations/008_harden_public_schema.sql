-- Keep the application schema private to the server-side runtime role.
-- Run with the database-owner role that creates future application objects so default ACLs
-- protect tables, sequences and functions created by that same role.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

DO $$
DECLARE
  role_name text;
  inherited_role record;
BEGIN
  FOR role_name IN
    SELECT rolname FROM pg_roles
    WHERE rolname IN ('anon', 'authenticated', 'admint_app')
  LOOP
    EXECUTE format('REVOKE CREATE ON SCHEMA public FROM %I', role_name);
    IF role_name IN ('anon', 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', role_name);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', role_name);
      EXECUTE format('REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM %I', role_name);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', role_name);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', role_name);
      EXECUTE format('ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM %I', role_name);
    ELSIF role_name = 'admint_app' THEN
      -- Preserve its required table grants; remove DDL, sequence/function access and role escalation.
      EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM admint_app';
      EXECUTE 'REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM admint_app';
      FOR inherited_role IN
        SELECT parent.rolname
        FROM pg_auth_members membership
        JOIN pg_roles parent ON parent.oid = membership.roleid
        WHERE membership.member = (SELECT oid FROM pg_roles WHERE rolname = 'admint_app')
      LOOP
        EXECUTE format('REVOKE %I FROM admint_app', inherited_role.rolname);
      END LOOP;
      -- Hosted owners are not superusers and may not name the SUPERUSER attribute, so check it instead.
      IF (SELECT rolsuper FROM pg_roles WHERE rolname = 'admint_app') THEN
        RAISE EXCEPTION 'admint_app must not be a superuser';
      END IF;
      EXECUTE 'ALTER ROLE admint_app LOGIN NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT';
    END IF;
  END LOOP;
END
$$;

# Deploying a test instance

## Environment variables
- `DATABASE_URL`: the pooled connection string for the restricted `admint_app` runtime role (see `db/deploy/supabase_app_role.sql`)
- `DATABASE_CA_FILE`: `certs/db-ca.crt` when using Supabase
- `APP_ORIGIN`: the exact public HTTPS origin (required for production API writes)

Copy the pooler host exactly from the Supabase dashboard (Connect button). The `aws-N` prefix differs between projects, and a wrong one fails with `tenant/user not found`.

Remote PostgreSQL databases use TLS with certificate verification by default. Do not set `sslmode=disable`, `sslmode=allow`, `sslmode=prefer`, `sslmode=no-verify`, or `ssl=0` for a remote host; the application now rejects these downgrade settings. If your provider requires a private CA, configure `DATABASE_CA` or `DATABASE_CA_FILE`. Keep plaintext connections limited to local development or Unix sockets.

## Preview database isolation

A Vercel preview must use a separate test database and a branch-scoped `DATABASE_URL`; do not copy the production database credential into preview deployments. Set the preview `APP_ORIGIN` to the exact preview hostname and use test-only email/bot-provider credentials. Until an isolated preview database is configured, `/api/health` correctly returns 503 and database-backed flows cannot be exercised there. This is intentional fail-closed behavior, not a reason to expose production data to a preview.

## Email links (optional)
Create a Resend account, verify a sending domain, then set `RESEND_API_KEY` and `MAIL_FROM` (and `APP_ORIGIN`). Once set, earning points and submitting campaigns need a confirmed email, including for existing accounts, and password reset by email appears on the reset page. Run migrations `014_email_links.sql` and `015_unique_email_tokens.sql`, then re-run the role script before deploying this code, whether or not email is switched on.

## Bot check (optional)
In Cloudflare, add a Turnstile widget for your domain and set `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`. It protects sign-up and reset-link requests. It raises the cost of fake accounts but does not stop determined fraud.

## Vercel without the GitHub integration
Deploy one `package.json` (listing `next`, `react`, `react-dom`) with this install command, pinning a commit:

```
curl -sfL https://codeload.github.com/OWNER/Admint/tar.gz/SHA|tar xz --strip-components=1&&sh scripts/hosted-install.sh
```

Redeploy with the new commit SHA to update. With the GitHub integration installed, import the repository and set the Vercel project install command to `sh scripts/hosted-install.sh`. The default `npm install` is not sufficient: this script uses the committed lockfile, runs project verification, unit tests, TypeScript checks and the high-severity dependency audit, then downloads the Supabase CA certificate to `certs/db-ca.crt`, which is intentionally excluded from Git. Keep `DATABASE_CA_FILE` set to that exact path and the Vercel Node.js setting on `26.x`.

## First administrator

There is no administrator-bootstrap endpoint in the hosted application. Create the first admin only with the owner credential: `MIGRATION_DATABASE_URL='<owner connection>' npm run make-admin -- you@example.com`. The script serializes setup, refuses a second active admin and records the promotion in the audit log. Never put the owner URL in the hosted runtime.

## Database changes
Run migrations separately with a database-owner connection, for example `MIGRATION_DATABASE_URL='<owner connection>' npm run db:migrate`. Run this as the same database role that creates application tables so migration 008's default privileges protect future objects owned by that role. Do not configure this owner URL in the Vercel runtime. Keep the hosted `DATABASE_URL` restricted to `admint_app`; extend `db/deploy/supabase_app_role.sql` and add an explicit migration for any new application table or permission. The hosted role can delete expired/superseded email links but can only read their owner, purpose and expiry columns; it cannot read the token hashes consumed by the security-definer verification/reset functions. The hosted role's UPDATE privileges are column-scoped; do not restore whole-table UPDATE grants. Migration `007_column_level_update_grants.sql` tightens legacy column grants; migration `008_harden_public_schema.sql` revokes PUBLIC/browser-role schema access and tightens default privileges; migration `009_column_level_user_select.sql` limits runtime user reads to identity, role and authentication columns (never recovery hashes); migration `010_column_level_insert_and_admin_guard.sql` restricts inserts to application fields and blocks direct administrator signup; migration `011_secure_credential_mutations.sql` moves password changes, recovery-code validation/rotation, and account closure into restricted database functions so the runtime role cannot directly read or rewrite recovery hashes. Migration `012_owner_only_admin_bootstrap.sql` removes runtime admin setup, and `013_user_row_locks.sql` lets the runtime role lock a user row without write access. Re-run `db/deploy/supabase_app_role.sql` after every migration run, and deploy the matching code at the same time.

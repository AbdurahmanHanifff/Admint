# Deploying a test instance

## Environment variables
- `DATABASE_URL`: the pooled connection string for a restricted role (see `db/deploy/supabase_app_role.sql`)
- Remote databases are connected with verified TLS. Add `?sslmode=disable` only for a private database without TLS.
- `DATABASE_CA_FILE`: `certs/db-ca.crt` when using Supabase
- `APP_ORIGIN`: the public https address
- `CLIENT_IP_HEADER`: only behind your own reverse proxy (not needed on Vercel)
- `ADMIN_SETUP_CODE`: 20+ random characters, used once on the Account page to create the first admin

Copy the pooler host exactly from the Supabase dashboard (Connect button). The `aws-N` prefix differs between projects, and a wrong one fails with `tenant/user not found`.

## Vercel without the GitHub integration
Deploy one `package.json` (listing `next`, `react`, `react-dom`) with this install command, pinning a commit:

```
curl -sfL https://codeload.github.com/OWNER/Admint/tar.gz/SHA|tar xz --strip-components=1&&sh scripts/hosted-install.sh
```

Redeploy with the new commit SHA to update. With the GitHub integration installed, import the repository and set the install command to `sh scripts/hosted-install.sh`.

## Database changes
Migrate **before** deploying code that needs it. `005_review_revision.sql` is required by the current admin and campaign pages.

Run `npm run db:migrate` with an owner connection, then grant the app role access to any new table.

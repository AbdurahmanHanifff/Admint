# Architecture (test mode)

Next.js App Router. Server components read PostgreSQL; writes go through `app/api/*` route handlers that check Origin, session and role. Sessions are random tokens stored hashed; passwords use scrypt. Rewards are written in one transaction that consumes a campaign view and appends to `point_ledger`. Row level security is on with no policies, so only the app's table-owner connection can read data.

## Wallet linking
Server-issued, single-use, five-minute challenge bound to domain, account, address and chain; signature verified server-side.

## Database role boundary\n\nThe hosted runtime role is a dedicated `NOINHERIT`, non-superuser, non-replicating, non-bypass role. It receives schema `USAGE`, no schema `CREATE`, no sequence access, column-scoped `UPDATE` grants, and restricted `users` SELECT and table INSERT allowlists; recovery-code hashes and unused metadata are not readable, password/recovery changes and account closure are limited to audited database functions, and new administrator rows are rejected at the database layer. Migrations run separately with the database-owner credential; migration 008 revokes `PUBLIC` access to existing objects and applies safe default privileges for objects created by that migration owner. Re-run the role-grant script after changing application table permissions.\n\n## Explicitly absent
Advertiser payments, redeemable rewards, payouts, third-party ad delivery, email verification, fraud detection.

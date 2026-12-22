# Architecture (test mode)

Next.js App Router. Server components read PostgreSQL; writes go through `app/api/*` route handlers that check Origin, session and role. Sessions are random tokens stored hashed; passwords use scrypt. Rewards are written in one transaction that consumes a campaign view and appends to `point_ledger`. Row level security is on with no policies, so only the app's table-owner connection can read data.

## Wallet linking
Server-issued, single-use, five-minute challenge bound to domain, account, address and chain; signature verified server-side.

## Explicitly absent
Advertiser payments, redeemable rewards, payouts, third-party ad delivery, email verification, fraud detection.

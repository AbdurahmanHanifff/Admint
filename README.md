# AdMint

AdMint is an advertiser-funded rewards marketplace built with Next.js, TypeScript and PostgreSQL. It runs in **test mode**: rewards are non-redeemable test points. It does not serve paid ads, create redeemable earnings, bill advertisers, or send cryptocurrency.

## What works
- Email and password accounts (viewer, advertiser, admin)
- Advertisers draft, submit, withdraw, delete, pause and resume campaigns; admins approve, reject with a reason, or take down live campaigns; viewers can report an ad
- Viewers read a sponsored message for a server-enforced minimum time and earn test points (once per campaign per day, 20 views a day)
- Append-only point ledger and view limits that cannot be overspent
- Wallet ownership verification by signed message (Ethereum, Polygon, Arbitrum One, Base; ordinary wallets only, not smart-contract wallets)

## Test instance
https://admint-test.vercel.app (test mode, points have no value)

## Run locally
Needs Node.js 26.x and PostgreSQL 14+.
```bash
npm ci
export DATABASE_URL=postgres://user:password@localhost:5432/admint
MIGRATION_DATABASE_URL="$DATABASE_URL" npm run db:migrate
npm run dev
```
Open http://localhost:3000. To create the first administrator, sign up, then use the owner connection (never the hosted app-role URL): `MIGRATION_DATABASE_URL="$DATABASE_URL" npm run make-admin -- you@example.com`. The script is single-admin-only and writes an audit event.

## Deploying a test instance
Set the restricted `admint_app` `DATABASE_URL` and `APP_ORIGIN` on the host. Run migrations separately with a database-owner connection (`MIGRATION_DATABASE_URL=...`); never store the owner connection in the hosted app's runtime environment. Use TLS to the database.

## Checks
```bash
npm run verify && npm test && npm run typecheck && npm run build
# end-to-end tests: use a throwaway database
export MIGRATION_DATABASE_URL="$DATABASE_URL"
npm run db:migrate && sh scripts/test-app-role.sh && sh scripts/test-hosted-owner.sh && CLIENT_IP_HEADER=x-test-client-ip npm run test:e2e
```

## Known limits
- The timer proves time passed, not that a person paid attention. Anyone can create several accounts, so points must not gain value without real anti-fraud checks.
- Email verification and reset links are off until `RESEND_API_KEY` and `MAIL_FROM` are set. Without them, password reset uses a one-time recovery code.
- Per-IP limits apply on Vercel, or behind a proxy you trust that sets `CLIENT_IP_HEADER`.

## Monetization and profitability
AdMint's first practical revenue path is direct, prepaid sponsorship campaigns, subject to legal and provider approval for the reward model. See [the unit economics and profitability plan](docs/UNIT_ECONOMICS.md) for contribution-margin formulas, pricing controls, metrics, and go/no-go gates. AdSense is suitable only for a separate original-content section with ordinary, non-incentivized traffic—not the paid-to-view/reward flow.

## Payments
Live payment collection and viewer payouts are **not enabled**. See [SAFE_PAYMENTS.md](docs/SAFE_PAYMENTS.md) for the Guyana bank-acquirer route, required merchant approval and hosted-checkout safeguards, and why cash/crypto payouts remain gated. Do not treat test points or linked wallets as money.

## Before any real money
An ad provider that explicitly permits the exact incentivized model and Guyana traffic, legal and compliance review, a payout provider, fraud controls, and an independent security review are required. See `SECURITY.md`, `docs/LAUNCH_CHECKLIST.md`, `docs/REAL_MONEY.md`, `docs/SAFE_PAYMENTS.md`, and `docs/AD_PROVIDER_POLICY.md`. The SQL in `docs/database/` is an earlier design draft; the live schema is in `db/migrations/`.

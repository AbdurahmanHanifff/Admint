# AdMint backend API contract (planning draft)

This describes the intended production contract. The test-mode routes in `app/api/` cover a smaller version; funding and payout endpoints are **not implemented**.

## Identity and wallet proof
- `POST /api/v1/auth/wallet/challenge`: authenticated session; accepts address and chain ID; returns one-time nonce, exact signing message, domain and expiry.
- `POST /api/v1/auth/wallet/verify`: accepts challenge ID and signature; server verifies EIP-191/EIP-712 signature, address, domain, chain, expiry, nonce unused, then consumes nonce atomically.
- Never accept a client-submitted `verified=true`, balance, reward total, or campaign spend.

## Advertiser
- `POST /api/v1/advertiser/campaigns`: create draft; enforce owner authorization, schema validation and budget ceilings.
- `POST /api/v1/advertiser/campaigns/{id}/submit`: review queue, no automatic live serving.
- `GET /api/v1/advertiser/campaigns/{id}/report`: owner-only aggregate reporting; avoid exposing viewer identity.
- Funding, billing, and campaign activation stay disabled until provider and legal approval.

## Viewer rewards
- `GET /api/v1/viewer/rewards`: server-calculated ledger summary.
- `POST /api/v1/events/ad-completion`: accept provider-signed or server-verifiable completion evidence only; validate campaign, session, anti-fraud signals and unique event key.
- Awarding must happen in one database transaction with unique idempotency key and budget reservation. Never trust a browser timer or client-side completion flag.

## Payouts
- `POST /api/v1/payouts`: require verified wallet, eligibility, available balance, supported chain/asset, risk checks and idempotency key; reserve balance atomically.
- `GET /api/v1/payouts/{id}`: owner-only status.
- Admin approval and provider execution must be separate roles/stages; callbacks require provider signature verification and replay protection.
- Never send tokens from a browser. Never request a seed phrase or private key.

## Common controls
- TLS, secure HttpOnly SameSite cookies, CSRF protection, strict origin/CORS policy, schema validation, rate limits and abuse controls.
- Server-side authorization on every object; deny by default.
- Admin MFA, least privilege, audit trail, alerting, secret rotation, backups and restore tests.
- Privacy minimization, retention/deletion policy and user consent.
- API versioning, structured errors, request IDs, monitoring and incident-response runbook.
- Before real rewards: independently review ad-network terms (including explicit permission for transferable crypto rewards), local law, KYC/AML/sanctions requirements, tax, consumer protection and payout provider support.

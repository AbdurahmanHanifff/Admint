# Test deployment release gate

This checklist is for deploying or refreshing a **test-only** AdMint instance. It is not approval for a financial launch.

## Before deployment
- [ ] Confirm target is a non-production project and database; never reuse a production financial database.
- [ ] Confirm the deployment commit is from a reviewed branch and CI is green.
- [ ] Set a dedicated restricted app-role database URL; keep owner/migration credentials out of runtime variables.
- [ ] Set the exact HTTPS `APP_ORIGIN`; verify trusted proxy/IP-header configuration for the hosting platform.
- [ ] Configure email and bot-check secrets only if those features are enabled; never commit secrets or paste them into issue comments.
- [ ] Confirm all wallet, reward, withdrawal and payout interfaces clearly say test-only / non-redeemable points.

## Smoke tests after deployment
- [ ] Health endpoint reports service health without exposing environment variables, database details, secrets or user data.
- [ ] Register, sign in, sign out and password recovery behave as expected.
- [ ] Viewer cannot access advertiser/admin actions; advertiser cannot access admin tools.
- [ ] Campaign moderation and report flows work; unapproved campaigns are not publicly served.
- [ ] Reward points are granted only after server-side eligibility and limits; repeated requests do not double-credit.
- [ ] Wallet connection verifies address ownership only; no private key, seed phrase or signature secret is stored.
- [ ] Invalid origin, malformed payload, rate-limit breach and unauthenticated privileged request fail closed.
- [ ] Logs contain useful event IDs but no passwords, tokens, email recovery codes, wallet signatures or sensitive personal data.

## Rollback and incident readiness
- [ ] Know the previous verified deployment and how to roll back quickly.
- [ ] Confirm database backup and restore procedure; test restore in a separate environment.
- [ ] Document who can disable campaigns, rewards, wallet verification and the whole service.
- [ ] Record test results, deployed commit SHA, date, reviewer and unresolved issues.

## Stop conditions
Do not deploy if CI fails, migration ownership is unclear, secrets are exposed, a high-severity vulnerability is unresolved, or the target accidentally enables redeemable balances or real payouts.

Real-money launch remains blocked pending provider approval, Guyana-specific legal/compliance advice, a real-money ledger and payout controls, independent security review, and explicit owner approval. See [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md), [REAL_MONEY.md](REAL_MONEY.md), and [AD_PROVIDER_POLICY.md](AD_PROVIDER_POLICY.md).

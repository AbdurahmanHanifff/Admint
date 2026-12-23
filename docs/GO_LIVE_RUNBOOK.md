# AdMint Go-Live / Rollback Runbook (Future Use)

**Do not use this runbook to enable real-money features in the current prototype.**

## Pre-launch validation
- Confirm product/ad provider contract explicitly allows transferable crypto rewards in each target territory.
- Obtain legal, compliance, privacy and tax sign-off; establish applicable identity verification and sanctions controls.
- Run dependency, CodeQL, SAST, DAST, secret scanning and independent penetration tests; close critical/high findings.
- Verify authentication, MFA, object-level authorization, wallet challenge/replay protection, append-only ledger and transactional payout reservation.
- Test provider webhooks with signature validation, replay attacks, timeouts and duplicate callbacks.
- Run load, abuse, fraud, reconciliation, backup/restore and disaster-recovery exercises.
- Set conservative campaign and payout caps, daily loss limits, alert thresholds and an operational owner.
- Confirm no private keys or seed phrases are collected; use a qualified payout provider and user-owned destination wallets.

## Controlled launch
1. Deploy to staging with test assets only.
2. Run smoke tests and verify health/readiness flags remain truthful.
3. Launch with allowlisted test advertisers/users and non-transferable test points.
4. Review fraud, latency, ledger reconciliation, provider callbacks and support tickets.
5. Increase exposure only after written sign-off and documented monitoring coverage.

## Emergency pause
- Disable campaign serving and new reward accrual through server-side feature flags.
- Stop new payout requests; do not delete or rewrite ledger entries.
- Preserve audit logs, provider references and incident evidence.
- Notify security, operations, compliance and affected users as required.
- Reconcile balances and provider state; investigate and patch in staging.
- Resume only after incident review, tests and authorized sign-off.

## Rollback
- Roll back application release using the hosting platform's verified prior deployment.
- Use backward-compatible database migrations; never restore a snapshot over newer financial history without reconciliation.
- Revoke exposed credentials and rotate secrets if compromise is suspected.
- Confirm status page, health checks, payout pause and campaign kill switch after rollback.

## Current prototype limitation
No live campaign, reward, payout, feature-flag, or production rollback service is implemented by this document.

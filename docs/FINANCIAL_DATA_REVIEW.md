# Financial data model review — required before implementation

This reviews `docs/database/001_core_schema.sql`; it does not imply a live database exists. The schema is a starting point, not safe for real funds.

## Blocking schema gaps

1. **Separate demo points from money.** The ledger currently permits both POINT and USDT. Do not treat demo points as a stablecoin balance. Prefer separate typed accounting domains or strict asset/network rules enforced by the database and service.
2. **Define monetary units.** Document integer units and exact decimal scale. Verify token decimals for each exact contract; do not assume all USDT representations are identical.
3. **Identify assets precisely.** A ticker is not an asset identity. Store canonical chain ID and verified token contract (or provider asset ID), with an operations-controlled allowlist.
4. **Enforce payout ownership.** The payout row references a wallet but does not prove that wallet belongs to the same user. Enforce via composite foreign key or equivalent database constraint.
5. **Model reservations explicitly.** Payout requests need atomic balance reservation/debit lifecycle tied to ledger entries. Prevent concurrent requests spending the same available balance. Release/reverse reservations exactly once on rejection, failure or cancellation.
6. **Enforce state transitions.** Define legal payout transitions and prevent skipping approval or casually reopening terminal states. Maintain updated_at reliably.
7. **Strengthen ledger semantics.** Define allowed signs by event type, constrain metadata, uniquely identify provider events, and use compensating entries. Application roles must not update/delete ledger rows.
8. **Protect advertiser budgets.** Reserve and increment spend transactionally under concurrency control. Prevent overspend; record funding, refunds, chargebacks and spend audibly.
9. **Protect audit integrity.** Restrict writes to trusted services, prevent ordinary updates/deletes, exclude secrets and unnecessary personal data, and define retention/export controls.
10. **Add operational limits.** Define payout min/max, daily limits, supported networks, confirmation policy, idempotency, reconciliation and manual review.

## Required implementation tests

- A user cannot create a payout referencing another user's wallet.
- Parallel payout requests cannot reserve more than available balance.
- Duplicate ad-provider and payout callbacks have no duplicate financial effect.
- Payout transitions cannot bypass approval or reopen terminal states without audited exception.
- Concurrent campaign events cannot exceed funded/reserved budget.
- Unsupported chain/token pairs and mismatched contracts are rejected.
- Ledger mutation fails for application roles; compensating entries reconcile correctly.
- Failed payout/refund flows restore the correct balance exactly once.

## Release decision

Treat every item above as a launch blocker. Keep real rewards, advertiser funding and crypto payouts disabled until schema, migrations, authorization, transactional services and tests are implemented and independently reviewed.

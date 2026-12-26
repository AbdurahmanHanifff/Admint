# Provider integration contract (pre-launch)

This defines the engineering requirements for adding an approved ad/offer, payment, or payout provider. It does not activate any integration.

## Country eligibility

AdMint account access is not geographically gated. Country checks are capability-specific and use provider-published eligibility, account approval, and actual offer inventory. A provider returning unavailable for Guyana must not disable registration, login, wallet ownership verification, or other providers. Do not spoof location or identity.

## Offerwall conversion callbacks

- Use a dedicated provider adapter and endpoint; never trust client-side completion claims.
- Verify provider signature over the exact raw body using the provider's published scheme; reject missing/invalid signatures and stale timestamps.
- Enforce unique provider conversion/event identifiers and idempotent processing.
- Store a payload digest and provider event metadata, not unnecessary sensitive user data.
- Verify campaign/provider/user mapping, conversion status, allowed country, rate limits, and reversal/chargeback state.
- Do not credit rewards until the provider's conversion is verified, payable, and economically cleared; support reversal as a separate immutable ledger event.
- Separate provider revenue from viewer reward liability; maintain reserves and daily reconciliation.
- Keep secrets server-side and rotate them. Never expose keys in frontend code, URLs, logs, or repository commits.

## Advertiser hosted checkout

- Create payment orders server-side with fixed amount/currency and random unique ID.
- Redirect only to a provider-hosted checkout using documented API credentials and verified HTTPS endpoints.
- Mark paid only on a verified signed webhook or reconciled settlement record—not on browser return, screenshot, or submitted receipt.
- Deduplicate event IDs, reject replay, lock order and transition status transactionally.
- Refunds, chargebacks, partial settlements, and disputes are explicit states and journal events.
- Never store card PAN/CVV or online banking credentials.

## Crypto payout

- Never hold private keys or seed phrases for users. Wallet connection proves address control only; it is not a payout authorization.
- Require provider approval, current legal review for Guyana, sanctions/KYC controls where required, source-of-funds checks, funded reserves, withdrawal limits, cooldown, manual risk review, idempotency, and reconciliation.
- Use a vetted custodial payout provider or a user-controlled wallet flow; do not silently transfer assets or claim payouts are live without provider confirmation.
- Live payout feature flag defaults off. Missing configuration, failed compliance checks, or unsupported country must fail closed for that payout route only.

## Launch acceptance tests

Test success, decline, timeout, duplicate callback, invalid signature, replay, refund, chargeback, partial settlement, provider outage, Guyana unsupported inventory, unsupported payout country, user fraud limits, ledger balancing, reconciliation mismatch, and safe feature-off behavior. Require staging evidence and review before production activation.

## Present status

AdMint's current points are non-redeemable test points. No live payment order processing, provider conversion callback, or crypto payout is activated. The migration `016_money_foundation.sql` only adds private server-side schema groundwork; it does not make balances payable or fund campaigns.

# AdMint safe payments: staged implementation and activation rules

**Current state: no live payments are enabled.** This document defines the safe route to enable advertiser payments without exposing card data, falsely crediting balances, or activating cryptocurrency transfers before legal clearance.

## 1. Separate the two money flows

AdMint has two distinct payment directions:

1. **Advertiser → AdMint:** collect prepaid campaign funding.
2. **AdMint → viewer:** pay a reward or withdrawal.

They must never share a balance or be treated as the same liability. A verified wallet address is not a payout account, a completed view is not a payable conversion, and a pending provider event is not settled cash.

## 2. First supported path: bank/card collection for advertisers

For a Guyana-based business, investigate a merchant-acquiring relationship with Scotiabank Guyana. The bank publicly describes e-commerce processing, hosted payments / virtual terminal, 3-D Secure, and settlement directly to the merchant's business account. This is a merchant application and approval process; a normal bank account or POS terminal alone does not provide API credentials.

Official starting point: [Scotiabank Guyana — Credit & Debit Card Processing](https://gy.scotiabank.com/corporate-and-commercial/cash-management-services/credit-card-processing.html).

Before implementation, obtain written confirmation from the bank/acquirer of:
- AdMint's business eligibility and approval for its exact advertiser-funded rewards-marketplace business model.
- E-commerce product and integration specification (hosted checkout preferred), sandbox and live credentials, webhook/callback authentication, 3-D Secure requirements, supported currencies, settlement timing, fees, refunds, disputes and chargebacks.
- Whether campaign funding, digital advertising, and the proposed user reward mechanics are acceptable under the merchant agreement.

**Do not collect or store PAN, CVV, magnetic-stripe data, or online-banking credentials in AdMint.** Use the bank/acquirer's hosted checkout so payment credentials never pass through AdMint servers. Do not build against undocumented endpoints or use a personal account to collect commercial payments.

Stripe is not a viable default for a Guyana-incorporated merchant: Guyana is not listed on Stripe's current supported-country page. Do not attempt to bypass this using a false business address or another person's account.

## 3. Payment state machine (required before live collection)

Every advertiser funding order must have a unique server-generated ID and immutable amount/currency. Allowed transitions:

- created → pending
- pending → settled only after a verified provider webhook or independently reconciled bank/acquirer record
- pending → failed or expired
- settled → partially_refunded or refunded only with a matching verified refund/reversal record

A browser redirect, screenshot, user-submitted receipt, or client-side "success" parameter must never mark an order paid.

Required controls:
- Verify webhook signatures against the raw request body; enforce timestamp tolerance and replay protection.
- Store provider event IDs with a unique constraint; process each event idempotently.
- Lock the payment order in a database transaction before changing state.
- Write append-only double-entry accounting entries for settled cash, campaign funding liability, fees, refunds and chargebacks.
- Reconcile provider settlement reports to bank deposits daily.
- Do not make campaign budget spendable until settlement is confirmed and the applicable refund/chargeback reserve is retained.
- Never let a campaign spend more than its available, settled funding.
- Keep provider secrets in the deployment secret manager; never in Git, client bundles, logs or database rows readable by the app user.
- Alert on signature failures, duplicate events, unexplained balance differences, negative balances and payout anomalies.

## 4. Viewer payouts: remain disabled

AdMint must not promise withdrawable cash, crypto, or transferable tokens until:
- Guyanese legal counsel has reviewed the current law and the exact reward/payout structure in writing;
- the chosen payout provider has approved AdMint's business and Guyana operations;
- KYC/AML, sanctions screening, tax, consumer-protection, fraud, privacy, complaints and record-retention processes are designed and independently reviewed;
- the separate reward-liability ledger, reserves, payout authorization, idempotency, reconciliation and reversal controls have passed tests.

The Guyana AML/CFT National Coordination Committee's public notice reproduced in the FIU's virtual-asset risk assessment quotes section 72 of the Guyana Compliance Commission Act: it restricts specified virtual-asset business activities carried on in or from Guyana on behalf of others unless licensed, and states no licences would be issued on or before 31 December 2025. That notice does not by itself establish every legal position after that date. Obtain current written advice rather than assuming crypto payouts are allowed or permanently prohibited.

Official source: [FIU Guyana — Risk Assessment of Virtual Assets and VASPs, Appendix II, pp. 60–61](https://fiu.gov.gy/wp-content/uploads/2024/01/Risk-Assessment-Virtual-Assets-and-VASPs.pdf).

## 5. Why no automatic crypto payout has been added

FaucetPay documents server-side crypto payouts and a v2 send endpoint with idempotency keys and optional daily caps. Its documentation also says API keys must remain server-side. These are useful technical controls, but they do not constitute Guyana legal clearance, business approval, a funded payout reserve, or proof that AdMint's exact reward model is permitted.

Technical reference: [FaucetPay API reference](https://faucetpay.io/api-docs).

Do not add the FaucetPay API key or turn on its send endpoint until the legal and provider gates above are satisfied.

## 6. What can be safely done now

- Continue in test mode with non-redeemable points.
- Apply for a commercial e-commerce merchant account and request the hosted-checkout integration pack and sandbox credentials.
- Obtain written merchant approval for AdMint's exact business model.
- Keep the production database and live payment credentials isolated from test deployments.
- Once credentials and approval are available, implement the provider adapter, signed webhook, append-only money ledger, reconciliation and admin exception workflow in a separate reviewed PR.
- Run sandbox tests for success, decline, timeout, duplicate callback, invalid signature, replay, refund, chargeback, partial settlement and reconciliation mismatch before any live switch.

## 7. Activation checklist

Live advertiser collection is **NO-GO** until merchant underwriting, integration documentation, sandbox tests, security review, accounting reconciliation, refund/dispute operations and production secrets are ready.

Viewer cash/crypto payouts are **NO-GO** until the separate legal, provider, compliance, funding, fraud and payout controls are approved.

This staged approach allows AdMint to accept legitimate advertiser funding through a regulated acquiring channel without exposing payment credentials or prematurely creating redeemable user liabilities.

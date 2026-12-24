# Ad provider compatibility and crypto-reward policy

> **Read [REAL_MONEY.md](REAL_MONEY.md) first.** Guyana law may bar paying crypto rewards at all, whatever an ad provider permits.

**Reviewed: 24 December 2026.** This note is a product-integration guardrail, not legal advice or provider approval.

## Current AdMint status

The application remains a test-mode prototype. Its points are non-redeemable, its wallet feature verifies wallet ownership by message signature only, and it does not connect to a paid ad network or send cryptocurrency. Do not describe test points as cash or crypto earnings.

## Networks that should not be integrated for this reward model

- **Google AdMob / Google-served ads:** AdMob's behavioral policy says Google ads may not be placed in apps that promise payment or incentives for users to click or view ads. Its rewarded-ad policy also treats cryptocurrency as a direct monetary item, which is not an allowed rewarded-ad item. Do not put AdMob inventory in an app that promises users crypto for viewing ads.
- **Unity rewarded inventory:** Unity's Rewarded Inventory Policy prohibits offering real-world rewards (including cash, gift cards, goods, services, or anything of value) for viewing ads or taking actions connected to ads. The policy tells publishers making real-world reward offers to contact their Unity representative; obtain written approval and any additional terms before considering an exception. Do not assume ordinary rewarded-video approval covers crypto rewards.

Official policies:
- [Google AdMob behavioral policies](https://support.google.com/admob/answer/2753860?hl=en)
- [Google policies for ad units that offer rewards](https://support.google.com/admanager/answer/7496282?hl=en)
- [Unity Rewarded Ad Inventory Policy](https://unity.com/legal/rewarded-inventory-policy)

## Potential fit: Offerwall.GG

Offerwall.GG's published publisher terms describe an incentivized offerwall model: it supplies offers and signed conversion callbacks, pays the publisher, and leaves the publisher responsible for deciding and paying user rewards. Its published payout methods include FaucetPay USDT; its publisher terms state a $30 minimum and NET30 settlement. Its inventory includes paid website visits/ad views, video offers, surveys, games, sign-ups and other tasks. This is a closer fit for an incentivized-rewards business than standard AdMob inventory, but it is not a pure rewarded-video network.

Important limitations and safeguards:
- The provider pays AdMint, not AdMint's users. AdMint would remain responsible for user balances, payout execution, chargebacks, customer support, and compliance.
- The provider's documentation says inventory is country- and device-targeted and may be sparse or unavailable in some countries. Its public compliance policy does not publish a fixed country list. Confirm that a Guyana-based publisher can be paid and that Guyana users actually receive viable offers before committing to it.
- The provider's postback signature covers only `userId:transactionId:currencyAmount`. Other callback fields, including status and payoutUsd, are not covered by that signature. A production integration must reconcile transaction status and revenue through the authenticated conversions API, verify signatures in constant time, ignore `test=1` for balance changes, use unique transaction IDs, and handle reversals idempotently.
- Keep the placement secret on the server. Sign wall-entry links server-side so users cannot change the user ID attached to a click.

Official provider material:
- [Publisher agreement and payout terms](https://offerwall.gg/legal/publisher-terms)
- [Publisher onboarding and country availability guidance](https://offerwall.gg/help/topic/getting-started)
- [Developer integration guide](https://offerwall.gg/developers/quickstart)
- [Postback signature and reversal documentation](https://offerwall.gg/developers/postbacks)
- [Sanctions, verification and financial-crime policy](https://offerwall.gg/legal/compliance)

## Required gates before a real-money launch

1. Obtain an active publisher account, written approval for AdMint's exact incentivized-traffic model, and confirmed Guyana publisher-payout eligibility.
2. Verify live Guyana offer inventory and unit economics; do not promise a fixed user earning rate before this is measured.
3. Implement a separate append-only cash/reward ledger with signed provider events, reconciliation, reversals, idempotency, balance reservations and audit history. Do not repurpose the current test-point ledger as a money ledger.
4. Integrate a payout provider only after the legal entity, supported countries, fees, limits, custody model and user verification requirements are confirmed.
5. Complete jurisdiction-specific legal, tax, privacy, sanctions and KYC/AML review before collecting deposits or paying users.
6. Keep real payouts disabled until provider credentials, production database, monitoring, backups, incident response and an independent security review are complete.

**Decision:** do not integrate AdMob for crypto-per-view rewards. Treat Offerwall.GG as a candidate for a separately approved offerwall integration, not as an already approved or guaranteed source of Guyana traffic or revenue.

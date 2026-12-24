# Ad provider compatibility and crypto-reward policy

> **Read [REAL_MONEY.md](REAL_MONEY.md) first.** This is a product guardrail, not legal advice or provider approval.

## AdSense: only for separate, genuine content

Google AdSense can be a monetization option for a separate AdMint website section containing substantial, original content (for example, guides about advertising, privacy, digital safety, or earning-platform reviews), subject to Google's site approval and policies. Guyana is listed as an AdSense signup-available country. Google currently lists check and wire transfer as AdSense payment methods for Guyana; EFT and Hyperwallet are not listed. Verify the payment options inside the approved account before relying on them.

**Do not place AdSense ads on AdMint's paid-to-view / rewards-for-ad-viewing pages, or use AdSense impressions/clicks as the activity users are paid to perform.** Google explicitly prohibits compensating users for viewing or clicking non-rewarded ads and prohibits paid-to-click / paid-to-surf traffic. AdSense rewarded inventory only allows eligible indirect/non-monetary rewards usable within the publisher platform and non-transferable; cash and cryptocurrency are forbidden rewards. Therefore AdSense cannot fund AdMint's promised crypto-per-view earning model.

If adding a content section:
- Keep it genuinely useful, original, editorial content; do not make thin pages purely to display ads.
- Ads must be clearly distinguishable from navigation, buttons, offer links, and user tasks.
- Never ask, incentivize, or instruct users to click ads; do not place ads near controls likely to cause accidental clicks.
- Keep AdSense entirely separate from any rewarded offerwall or campaign viewer.
- Apply only after the site meets Google's eligibility and policy requirements; approval is Google's decision.

Official sources:
- [AdSense Program policies](https://support.google.com/adsense/answer/48182?hl=en)
- [AdSense behavioral policies: compensation programs](https://support.google.com/adsense/answer/2753860?hl=en)
- [AdSense rewarded ad policy](https://support.google.com/adsense/answer/9121589?hl=en-GB)
- [AdSense availability (Guyana listed)](https://support.google.com/adsense/answer/13402307?hl=en-PR)
- [Payment methods by country (Guyana: checks and wire)](https://support.google.com/adsense/answer/1714397)

## Current AdMint status

The application remains a test-mode prototype. Its points are non-redeemable, its wallet feature verifies wallet ownership by message signature only, and it does not connect to a paid ad network or send cryptocurrency. Do not describe test points as cash or crypto earnings.

## Networks not suitable for crypto-per-view rewards

- **Google AdMob / Google-served ads:** Google ads may not be placed in apps promising payment or incentives for viewing/clicking ads. Its rewarded-ad policy disallows direct monetary rewards including cryptocurrency.
- **Unity rewarded inventory:** Unity's policy prohibits real-world rewards for ad viewing absent an explicitly approved exception. Obtain written approval before considering it.

Official policies:
- [Google AdMob behavioral policies](https://support.google.com/admob/answer/2753860?hl=en)
- [Google policies for ad units that offer rewards](https://support.google.com/admanager/answer/7496282?hl=en)
- [Unity Rewarded Ad Inventory Policy](https://unity.com/legal/rewarded-inventory-policy)

## Potential fit: Offerwall.GG

Offerwall.GG describes an incentivized offerwall model, but this is not a pure rewarded-video network or an already approved source of Guyana traffic. Confirm publisher eligibility, inventory and exact model approval before integration.

A production integration must verify callbacks, reconcile conversions, ignore test callbacks for balances, use unique transaction IDs, handle reversals idempotently, and keep provider secrets server-side.

## Required gates before real-money launch

1. Obtain written approval for the exact incentivized model and confirm Guyana publisher-payout eligibility.
2. Verify live Guyana inventory and unit economics; never promise fixed earnings before measurement.
3. Build a separate append-only money ledger with signed provider events, reconciliation, reversals, idempotency, reservations and audit history.
4. Integrate payouts only after country coverage, fees, limits, custody and user verification are confirmed.
5. Complete legal, tax, privacy, sanctions and KYC/AML review.
6. Keep real payouts disabled until credentials, production database, monitoring, backups, incident response and independent security review are complete.

**Decision:** AdSense is a potential content-site revenue stream, not a funding source for paying users to watch or click Google ads.
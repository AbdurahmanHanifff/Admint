# Ad provider compatibility and crypto-reward policy

> **Read [REAL_MONEY.md](REAL_MONEY.md) first.** This is a product guardrail, not legal advice or provider approval.

## AdSense: only for separate, genuine content

Google AdSense can be a monetization option for a separate AdMint website section containing substantial, original content (for example, guides about advertising, privacy, digital safety, or earning-platform reviews), subject to Google's site approval and policies. Guyana is listed as an AdSense signup-available country. Google's payment-method table lists checks and wire transfer for Guyana; EFT and Hyperwallet are not listed. Verify the payment options inside the approved account before relying on them.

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

## Candidate integration: Offerwall.GG

Offerwall.GG is a stronger candidate than a conventional rewarded-video network because it explicitly offers incentivized installs, games, surveys, sign-ups, timed visits and other offers. Its public publisher terms say it can work with publishers in almost all countries except comprehensively sanctioned jurisdictions; its help centre says offer availability varies materially by country. This is **not** confirmation of meaningful live inventory, approval of AdMint's exact model, or a confirmed Guyana payout route.

Publicly listed commercial terms currently include:
- Publisher earnings are paid to AdMint, not directly to AdMint's users. AdMint remains responsible for any user rewards and liabilities.
- Publisher earnings become payable 30 days after the earning month ends; requested payouts are described as NET30.
- The stated publisher withdrawal minimum is US$30.
- FaucetPay crypto payout is listed as a worldwide option, but AdMint must confirm account-level Guyana eligibility, asset/network support, fees, identity checks and payout conditions in writing.
- Advertiser campaigns are prepaid and charged on confirmed actions. Reversals may occur; never promise or pay users more than cleared, non-reversible revenue supports.

Before integration, contact the provider and obtain written answers confirming: (1) Guyana publisher onboarding and payout eligibility; (2) actual current offer volume and categories for Guyana; (3) approval for AdMint's exact user reward, wallet and withdrawal design; (4) postback signature, retry, reversal and dispute rules; and (5) fees, payout timing, reserves and any traffic-quality restrictions.

Public provider information:
- [Publisher agreement](https://offerwall.gg/legal/publisher-terms)
- [Publisher onboarding and country availability](https://offerwall.gg/help/topic/getting-started)
- [Publisher earnings and payout terms](https://offerwall.gg/help/topic/earnings)
- [Payout methods](https://offerwall.gg/payouts)
- [Offer inventory and publisher product](https://offerwall.gg/publishers)

A production integration must verify signed callbacks, reconcile conversions, ignore test callbacks for balances, use unique transaction IDs, handle reversals idempotently, enforce per-country and per-user limits, and keep provider secrets server-side. Never credit a user's withdrawable balance solely because a browser says an offer was completed.

## Required gates before real-money launch

1. Obtain written legal advice on the exact Guyana operating model, including virtual assets, rewards, transfers, custody, tax, privacy, sanctions, consumer protection and KYC/AML.
2. Obtain written provider approval for AdMint's exact incentivized model and Guyana publisher-payout eligibility.
3. Verify actual Guyana inventory and positive unit economics after user rewards, provider fees, payout fees, fraud, reversals, support and acquisition costs.
4. Build a separate append-only money ledger with signed provider events, reconciliation, reversals, idempotency, reservations and audit history.
5. Integrate payouts only after country coverage, fees, limits, custody and user verification are confirmed.
6. Keep real payouts disabled until credentials, production database, monitoring, backups, incident response and independent security review are complete.

**Decision:** AdSense is a potential content-site revenue stream, not a funding source for paying users to watch or click Google ads. Offerwall.GG is a candidate for a separately approved offerwall integration, not an already cleared or guaranteed source of Guyana revenue.

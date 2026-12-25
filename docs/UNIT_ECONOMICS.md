# AdMint unit economics and monetization plan

This document defines how AdMint can become commercially sustainable without relying on prohibited ad incentives or unverified payout assumptions. It is a planning and measurement framework, not a forecast or legal opinion.

## Recommended first revenue model

Start with **direct, prepaid sponsorship campaigns from local businesses**. Sell a clearly described sponsored placement or verified campaign interaction. Do not promise users cash, crypto, phone credit, or other redeemable value until the reward model has written legal clearance and a provider contract that explicitly permits it.

AdSense may be considered only on a separate, genuinely useful editorial section with original content and normal, non-incentivized traffic. It must not appear in the task/reward flow, and users must never be asked or rewarded to view or click AdSense ads. AdSense is an ancillary content revenue stream, not the funding source for viewer rewards.

## Per-campaign contribution margin

For each campaign, record:

- (P): advertiser cash actually collected, excluding taxes.
- (R): viewer reward cost attributable to completed and approved actions.
- (F): payment processing, provider, network, and payout fees.
- (M): moderation, support, and campaign operations cost.
- (A): attributable acquisition cost for the advertiser and traffic.
- (L): expected fraud, reversal, refund, and chargeback loss.

**Campaign contribution = P - R - F - M - A - L**

**Contribution margin % = campaign contribution / P × 100**

Do not count submitted campaign budgets, pending conversions, unconfirmed postbacks, test points, or wallet balances as revenue. Recognize revenue only when the advertiser payment is settled under the applicable accounting policy.

A campaign must be rejected or repriced if its forecast contribution is non-positive after realistic fraud and reversal assumptions. Keep a reserve for refunds and reversals before treating the remaining balance as available cash.

## Pricing and budget controls

1. Quote advertisers using a fixed campaign fee or a price per approved, verifiable action. Make the definition of a billable action explicit in the order.
2. Collect and settle advertiser funds before delivery; do not let campaign spend exceed collected, available funds.
3. Set a campaign-level spend cap, daily cap, start/end dates, and automatic stop condition.
4. Never bill advertisers for invalid, duplicate, self-generated, reversed, or otherwise disallowed actions.
5. Show advertisers the measurement method, reporting delay, refund policy, and what constitutes invalid traffic.
6. Do not guarantee views, conversions, earnings, or audience geography until actual inventory and measurement support those claims.

## Metrics required before scaling

Track these separately by acquisition channel, advertiser cohort, campaign, country, and device where lawful:

- **Settled advertiser revenue:** cash received and not pending.
- **Approved billable actions:** deduplicated, policy-compliant actions.
- **Effective revenue per action:** settled campaign revenue / approved billable actions.
- **Reward and variable cost per action:** all variable costs / approved billable actions.
- **Contribution margin:** both currency amount and percentage.
- **Advertiser acquisition cost (CAC):** sales and marketing spend / new paying advertisers.
- **Advertiser repeat rate:** advertisers who purchase again within the defined cohort window.
- **Viewer activation and retention:** verified users who complete eligible actions and return.
- **Invalid-action and reversal rate:** rejected or reversed actions / submitted actions.
- **Cash coverage:** unrestricted settled cash / accrued approved obligations.
- **Support and dispute rate:** disputes and support cases per 1,000 approved actions.

Do not optimize for raw views, sign-ups, or points issued. Optimize for positive contribution margin, advertiser retention, low invalid traffic, and fully funded obligations.

## Launch gates for real-value rewards

The current application is a test-mode prototype. Its points are not money and wallet linking only verifies address ownership. Do not activate redemption or crypto payouts until all of the following are complete:

1. A qualified Guyanese lawyer confirms the proposed business, rewards, wallet, custody, transfer, tax, consumer, privacy, sanctions, and KYC/AML requirements in writing.
2. The selected ad/offer provider confirms in writing that AdMint's exact incentivized model and Guyana publisher traffic are permitted, and confirms live inventory and payout terms.
3. The advertiser funding and user reward flows have an independently reviewed, append-only monetary ledger with idempotent signed provider events, reconciliation, reversals, reservations, and audit history.
4. A payout provider confirms country coverage, supported assets, custody model, fees, limits, compliance checks, and operational support.
5. Fraud controls, dispute handling, financial reserves, monitoring, backups, incident response, and an independent security review are complete.
6. Finance reporting reconciles advertiser receipts, liabilities, rewards, refunds, fees, taxes, and cash balances.

Until then, keep the product in test mode, keep balances non-redeemable, and do not market test points as earnings.

## Go/no-go rule

A campaign or market is **no-go** if provider approval, legal clearance, verified traffic, positive contribution margin, or full funding is missing. A launch is not commercially ready merely because the website builds or a wallet can connect.

# Launch checklist — not approved for production

Read [the real-money decision notes](REAL_MONEY.md) first: crypto payouts appear to be barred in Guyana at present.

- [ ] Complete authentication and role-based authorization
- [ ] Server-side wallet signature challenge, replay/domain/chain checks
- [ ] Dedicated production database and migrations
- [ ] Immutable, idempotent reward ledger with reconciliation
- [ ] Advertiser funding, budget controls, refunds and chargebacks
- [ ] Ad delivery provider contract expressly permitting crypto rewards
- [ ] Privacy and consent review; minimize analytics and personal data
- [ ] Anti-bot, ad-fraud, rate limiting and abuse response
- [ ] Payout provider, sanctions/KYC/AML assessment and jurisdiction-specific legal advice
- [ ] Admin MFA, least privilege, audit trail and emergency disable switches
- [ ] Backups, restore drills, incident response and monitoring
- [ ] Accessibility, mobile and end-to-end tests
- [ ] Production build and independent security review
- [ ] No real funds until all gates are signed off

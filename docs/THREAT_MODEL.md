# AdMint Prototype Threat Model

## Scope and status
This threat model covers the current AdMint test-mode application and the planned reward marketplace. The repository implements basic accounts and sessions, campaign moderation, server-enforced viewing timers, a non-redeemable test-point ledger, and message-signature wallet verification. It does not implement paid ad-provider delivery, advertiser billing, redeemable balances, deposits, or cryptocurrency payouts. The prototype has not had an independent security audit; treat every browser-originated value as untrusted.

## Assets to protect before launch
- Advertiser deposits, budgets and campaign balances
- User reward balances and payout requests
- Wallet association and payout destination integrity
- Account credentials, sessions, identity and compliance data
- Provider/API credentials and administrative privileges
- Campaign performance reports and audit evidence

## Trust boundaries
1. Browser UI to application server: client fields, timers, click counts and reward claims are attacker-controlled.
2. Application server to database: enforce access control, transactional invariants and append-only financial history.
3. Server to ad provider: verify provider authenticity and permitted reward format; reject replayed or fabricated completions.
4. Server to wallet/payout provider: verify payout destination, network, amount, provider callbacks and idempotency.
5. User/admin to privileged operations: require MFA, least privilege and audited approvals.

## Principal threats and mitigations
- **Fake ad completion / reward farming:** provider-backed evidence, server-side session validation, unique event IDs, rate limits, bot detection and campaign budget reservation.
- **Duplicate reward or payout:** database uniqueness constraints, idempotency keys, atomic balance reservation and reconciliation.
- **Wallet spoofing / account takeover:** nonce challenge with domain, chain and expiry binding; server signature recovery; one-time nonce consumption; session protection.
- **Cross-user object access (IDOR):** authorize every object read/write against authenticated owner; default deny; tests for horizontal privilege escalation.
- **Admin compromise:** MFA, separate reviewer roles, restricted actions, audit logs, alerts and emergency pause controls.
- **SQL injection / malformed payloads:** parameterized queries, strict schema validation, safe error responses and request limits.
- **Secrets leakage:** managed secrets, no secrets in source/client bundle/logs, rotation and least-privilege provider credentials.
- **Privacy overcollection:** data minimization, documented retention/deletion, consent and access controls.
- **Abusive or deceptive ads:** advertiser verification, content moderation, report/block mechanisms and manual review before activation.
- **Financial/legal exposure:** provider terms explicitly permitting crypto rewards, Guyana and user-location legal review, KYC/AML/sanctions/tax obligations and qualified compliance advice.

## Launch gates
No real ads, points redeemable for value, advertiser deposits, or crypto payouts until authentication, server APIs, secure ledger, provider integrations, legal approval, independent security review, production CI, monitoring, incident response and end-to-end tests are complete. This document is planning guidance, not proof that mitigations exist.


## Trusted client IP configuration
`CLIENT_IP_HEADER` may only be configured for a reverse proxy that overwrites the header with the real client address. Never trust a client-supplied forwarding header. Vercel uses its platform-provided `x-vercel-forwarded-for`; other hosts default to no IP-based limit until an explicitly trusted header is configured.


- Email-link token hashes are not readable by the hosted runtime role. It can read only the user, purpose and expiry columns needed for cleanup; verification and reset consume hashes inside narrowly scoped security-definer functions. This reduces the impact of an accidental query exposure.

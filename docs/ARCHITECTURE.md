# Prototype architecture

Next.js App Router frontend with static demo routes and a health endpoint. Wallet connection is client-side read-only EIP-1193 account/chain detection.

## Explicitly absent
Production authentication, authorization, database integration, campaign delivery, advertiser payments, reward ledger writes, wallet ownership signature verification, payout provider integration and fraud tooling.

## Wallet linking design gate
For real linking, generate a cryptographically random server nonce bound to authenticated user + chain + address; store only a hash, expiry and consumed status; require a wallet signature over a domain-separated message including app domain, address, chain ID, nonce and issued/expiry times; recover/verify signer server-side; atomically consume nonce and enforce unique address policy. Reject expired, replayed, wrong-domain, wrong-chain and wrong-user challenges. Never accept client claims of verification.

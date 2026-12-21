# AdMint

AdMint is an advertiser-funded rewards marketplace prototype built with Next.js, React and TypeScript. This repository contains a **demo application only**. It does not serve real ads, create redeemable earnings, verify wallet ownership, or send cryptocurrency.

## Requirements
- Node.js 20.9+ (Node 22 recommended)
- npm

## Run locally
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Checks
```bash
npm run verify
npm test
npm run typecheck
npm run build
```

## Demo routes
- `/` viewer demo with non-redeemable sample points
- `/advertise` advertiser portal preview
- `/admin` public operations preview (not a protected admin console)
- `/wallet` read-only injected EVM wallet connection preview
- `/api/health` reports demo status

## Safety boundary
No browser code can write financial ledger records. No private keys or seed phrases are collected. Wallet connection alone does **not** prove ownership. No live campaign delivery, real rewards, payouts, escrow, or crypto transfers are implemented. Do not deploy with real funds until authentication, server-side wallet signature verification, ledger controls, fraud monitoring, provider approvals, legal/compliance review, and end-to-end tests are complete.

See `SECURITY.md`, `docs/ARCHITECTURE.md`, `docs/LAUNCH_CHECKLIST.md`, `docs/FINANCIAL_DATA_REVIEW.md` and `docs/GO_LIVE_RUNBOOK.md` for risk and launch gates. The SQL files under `docs/database/` are design drafts only; migration `002_hardening_draft.sql` is not approved for production use.

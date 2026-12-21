import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const pkg = JSON.parse(readFileSync('package.json','utf8'));
const source = (path) => readFileSync(path,'utf8');
test('prototype explicitly identifies itself as demo-only', () => { const readme = source('README.md'); assert.match(readme,/demo application only/i); assert.match(readme,/does not.*send cryptocurrency/i); });
test('critical route and wallet files exist', () => { for (const p of ['app/page.tsx','app/wallet/page.tsx','app/api/health/route.ts','components/wallet-connect.tsx','lib/wallet.ts']) assert.ok(existsSync(p),`${p} exists`); });
test('health endpoint cannot imply real payout or production readiness', () => { const health = source('app/api/health/route.ts'); for (const field of ['liveAds: false','realRewards: false','walletOwnershipVerified: false','payouts: false','productionReady: false',"status: 'prototype'","readiness: 'not_ready'"]) assert.ok(health.includes(field),`health includes ${field}`); assert.doesNotMatch(health,/status:\s*'ok'/); });
test('required npm validation scripts are defined', () => { for (const s of ['verify','test','typecheck','build']) assert.ok(pkg.scripts[s],`${s} script`); });
test('wallet UI does not request seed phrase or private key', () => { const wallet = source('components/wallet-connect.tsx'); assert.match(wallet,/eth_requestAccounts/); assert.doesNotMatch(wallet,/eth_sendTransaction|personal_sign|eth_signTypedData/); assert.match(wallet,/ownership is not verified/i); });
test('wallet utility validates a 20-byte EVM address and handles invalid input', () => { const utility = source('lib/wallet.ts'); assert.match(utility,/\^0x\[a-fA-F0-9\]\{40\}\$/); assert.match(utility,/Invalid address/); });
test('admin demo warns it is public and not a protected console', () => { assert.match(source('app/admin/page.tsx'),/public demo UI/i); assert.match(source('app/admin/page.tsx'),/not a protected admin console/i); });
test('mobile layout and keyboard focus styles exist', () => { const css = source('app/globals.css'); assert.match(css,/@media\(max-width:600px\)/); assert.match(css,/focus-visible/); });
test('database design includes append-only ledger and idempotent payout protection', () => { const sql = source('docs/database/001_core_schema.sql'); assert.match(sql,/reward_ledger_immutable/); assert.match(sql,/BEFORE UPDATE OR DELETE ON reward_ledger/); assert.match(sql,/idempotency_key text NOT NULL UNIQUE/); assert.match(sql,/wallet_challenges/); assert.match(sql,/consumed_at timestamptz/); });
test('backend contract explicitly forbids trusting client reward claims', () => { const doc = source('docs/BACKEND_API_CONTRACT.md'); assert.match(doc,/Never trust a browser timer or client-side completion flag/); assert.match(doc,/server-calculated ledger summary/); assert.match(doc,/Never request a seed phrase or private key/); });

test('draft hardening migration enforces wallet ownership and ledger integrity', () => {
  const sql = source('docs/database/002_hardening_draft.sql');
  assert.match(sql,/FOREIGN KEY \(user_id, wallet_id\)/);
  assert.match(sql,/reward_ledger_event_sign_check/);
  assert.match(sql,/audit_events_immutable/);
  assert.match(sql,/payout_status_transition_guard/);
  assert.match(sql,/does not implement payout execution/i);
});

test('baseline response security headers include restrictive CSP directives', () => {
  const config = source('next.config.ts');
  for (const directive of ["default-src 'self'","object-src 'none'","frame-ancestors 'none'","base-uri 'self'","form-action 'self'"]) assert.ok(config.includes(directive),directive);
  assert.match(config,/Content-Security-Policy/);
});

test('wallet preview tracks account and network changes without signing', () => {
  const wallet = source('components/wallet-connect.tsx');
  assert.match(wallet,/accountsChanged/);
  assert.match(wallet,/chainChanged/);
  assert.match(wallet,/removeListener/);
  assert.doesNotMatch(wallet,/personal_sign|eth_signTypedData|eth_sendTransaction/);
});

test('local Node runtime matches the CI Node major version', () => {
  assert.equal(source('.nvmrc').trim(),'22');
  assert.match(pkg.engines.node,/>=20\.9/);
});

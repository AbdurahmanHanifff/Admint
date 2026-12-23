import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const pkg = JSON.parse(readFileSync('package.json','utf8'));
const source = (path) => readFileSync(path,'utf8');
test('critical route and wallet files exist', () => { for (const p of ['app/page.tsx','app/wallet/page.tsx','app/api/health/route.ts','components/wallet-connect.tsx','lib/wallet.ts']) assert.ok(existsSync(p),`${p} exists`); });
test('required npm validation scripts are defined', () => { for (const s of ['verify','test','typecheck','build']) assert.ok(pkg.scripts[s],`${s} script`); });
test('wallet utility validates a 20-byte EVM address and handles invalid input', () => { const utility = source('lib/wallet.ts'); assert.match(utility,/\^0x\[a-fA-F0-9\]\{40\}\$/); assert.match(utility,/Invalid address/); });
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
  const config = source('middleware.ts');
  for (const directive of ["default-src 'self'","object-src 'none'","frame-ancestors 'none'","base-uri 'self'","form-action 'self'"]) assert.ok(config.includes(directive),directive);
  assert.match(config,/Content-Security-Policy/);
});


test('local Node runtime matches the CI Node major version', () => {
  assert.equal(source('.nvmrc').trim(),'22');
  assert.match(pkg.engines.node,/>=20\.9/);
});

test('README states the app is test mode with no payouts', () => { const readme = source('README.md'); assert.match(readme,/test mode/i); assert.match(readme,/does not.*send cryptocurrency/i); });
test('wallet UI signs messages only and never sends transactions', () => { const wallet = source('components/wallet-connect.tsx'); assert.match(wallet,/personal_sign/); assert.doesNotMatch(wallet,/eth_sendTransaction|eth_signTransaction|eth_signTypedData/); });

test('password verification rejects malformed stored hashes safely', () => {
  const auth = source('lib/auth.ts');
  assert.match(auth, /!\/\^\[0-9a-f\]\{32\}\$\/i\.test\(salt/);
  assert.match(auth, /!\/\^\[0-9a-f\]\{128\}\$\/i\.test\(hash/);
});

test('logout clears the browser cookie even if session revocation fails', () => {
  const auth = source('lib/auth.ts');
  assert.match(auth, /finally\s*\{\s*\/\/ Clear the browser cookie[\s\S]*?jar\.delete\(COOKIE\)/);
});

test('wallet verification and unlink operations are rate limited and unlink is audited', () => {
  const verify = source('app/api/wallet/verify/route.ts');
  const unlink = source('app/api/wallet/unlink/route.ts');
  assert.match(verify, /rateLimit\(\`wallet-verify:\$\{user\.id\}\`, 20, 3600\)/);
  assert.match(verify, /wallet-verify-ip:/);
  assert.match(unlink, /rateLimit\(\`wallet-unlink:\$\{user\.id\}\`, 20, 3600\)/);
  assert.match(unlink, /wallet\.unlink/);
  assert.match(unlink, /isEvmAddress\(address\)/);
});

test('production sessions use a Secure host-only cookie with no insecure override', () => {
  const auth = source('lib/auth.ts');
  assert.match(auth, /__Host-admint_session/);
  assert.match(auth, /secure:\s*process\.env\.NODE_ENV\s*===\s*'production'/);
  assert.doesNotMatch(auth, /INSECURE_COOKIES/);
  assert.match(auth, /maxAge:\s*0/);
});

test('database cleanup and pool errors do not log raw driver messages', () => {
  const auth = source('lib/auth.ts');
  const db = source('lib/db.ts');
  assert.match(auth, /cleanup failed', detail\.code \?\? detail\.name/);
  assert.match(db, /database connection error', error\.code \?\? error\.name/);
  assert.doesNotMatch(auth, /cleanup failed', .*\.message/);
  assert.doesNotMatch(db, /database connection error', .*\.message/);
});

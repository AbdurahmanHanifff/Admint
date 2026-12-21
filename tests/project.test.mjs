import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const pkg = JSON.parse(readFileSync('package.json','utf8'));
test('prototype explicitly identifies itself as demo-only', () => {
  const readme = readFileSync('README.md','utf8');
  assert.match(readme,/demo application only/i);
  assert.match(readme,/does not.*send cryptocurrency/i);
});
test('critical route and wallet files exist', () => {
  for (const p of ['app/page.tsx','app/wallet/page.tsx','app/api/health/route.ts','components/wallet-connect.tsx','lib/wallet.ts']) assert.ok(existsSync(p),`${p} exists`);
});
test('no payout or production claims in health endpoint', () => {
  const health = readFileSync('app/api/health/route.ts','utf8');
  assert.match(health,/demo/i);
  assert.match(health,/payouts.*false/i);
});
test('required npm validation scripts are defined', () => {
  for (const s of ['verify','test','typecheck','build']) assert.ok(pkg.scripts[s],`${s} script`);
});

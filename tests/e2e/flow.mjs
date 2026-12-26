// Runs the built app against a real, already-migrated PostgreSQL database.
import test, { after, before } from 'node:test';
import { createHmac } from 'node:crypto';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import pg from 'pg';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const PORT = 3123;
const BASE = `http://localhost:${PORT}`;
const run = Date.now();
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
let server;

before(async () => {
  await db.connect();
  await db.query('DELETE FROM rate_limits');
  server = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], {
    env: { ...process.env, DATABASE_URL: process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL, APP_ORIGIN: BASE },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  for (let i = 0; i < 100; i++) {
    if (await fetch(`${BASE}/api/health`).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('server did not start');
});
after(async () => { server?.kill(); await db.end(); });

function client() {
  let cookie = '';
  const call = async (path, body, origin = BASE, ip = '198.51.100.42') => {
    const r = await fetch(BASE + path, {
      method: body ? 'POST' : 'GET',
      redirect: 'manual',
      headers: { cookie, 'x-test-client-ip': ip, ...(body ? { origin, 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const text = await r.text();
    return { status: r.status, body: r.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
  };
  return call;
}

async function account(name, role) {
  const call = client();
  const email = `${name}-${run}@example.test`;
  const r = await call('/api/auth/signup', { email, password: 'correct-horse-battery', role });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return Object.assign(call, { email });
}

const rewind = (viewId) => db.query("UPDATE ad_views SET started_at = started_at - interval '1 minute' WHERE id=$1", [viewId]);
const draft = { name: 'Launch', message: 'Hello <script>alert(1)</script>', durationSeconds: 5, rewardPoints: 7, viewLimit: 1 };
let advertiser, admin, viewer, viewer2, campaignId;

test('accounts: admin cannot be self-assigned, cross-origin writes are refused', async () => {
  advertiser = await account('adv', 'advertiser');
  admin = await account('admin', 'admin');
  viewer = await account('viewer', 'viewer');
  viewer2 = await account('viewer2', 'viewer');
  assert.equal((await db.query('SELECT role FROM users WHERE email=$1', [admin.email])).rows[0].role, 'viewer');
  assert.equal((await admin('/api/account', { action: 'admin', current: 'correct-horse-battery', code: 'disabled-in-runtime' })).status, 400, 'the application runtime cannot provision administrators');
  const promoted = spawnSync(process.execPath, ['scripts/make-admin.mjs', admin.email], {
    env: { ...process.env, MIGRATION_DATABASE_URL: process.env.DATABASE_URL },
    encoding: 'utf8',
  });
  assert.equal(promoted.status, 0, `owner-only first-admin script failed:\n${promoted.stdout}\n${promoted.stderr}`);
  assert.equal((await db.query('SELECT role FROM users WHERE email=$1', [admin.email])).rows[0].role, 'admin');
  assert.equal((await admin('/api/account', { action: 'close', current: 'correct-horse-battery' })).status, 409, 'the last active administrator cannot close their account');
  assert.equal((await viewer('/api/auth/logout', {}, 'https://evil.example')).status, 403);
  assert.equal((await client()('/api/auth/login', { email: viewer.email, password: 'wrong-password' })).status, 401);
  assert.equal((await client()('/api/auth/login', { email: viewer.email, password: 'correct-horse-battery' })).status, 200);
  assert.equal((await client()('/api/auth/login', { email: viewer.email, password: 'correct-horse-battery' + 'x'.repeat(201) })).status, 401, 'overlong password input is rejected rather than truncated');
});

test('campaign review: only an admin approves', async () => {
  assert.equal((await viewer('/api/campaigns', draft)).status, 403);
  assert.equal((await advertiser('/api/campaigns', { ...draft, link: 'javascript:alert(1)' })).status, 400);
  assert.equal((await advertiser('/api/campaigns', { ...draft, durationSeconds: '5' })).status, 400, 'numeric strings are not accepted as JSON integers');
  assert.equal((await advertiser('/api/campaigns', { ...draft, rewardPoints: true })).status, 400, 'boolean coercion is refused');
  campaignId = (await advertiser('/api/campaigns', draft)).body.id;
  assert.equal((await viewer('/api/views/start', { campaignId })).status, 409);
  assert.equal((await advertiser('/api/campaigns/status', { id: campaignId, action: 'submit' })).status, 200);
  assert.equal((await advertiser('/api/campaigns/status', { id: campaignId, action: 'approve', revision: 1 })).status, 403);
  assert.equal((await admin('/api/campaigns/status', { id: campaignId, action: 'approve', revision: '1' })).status, 400, 'review revision must be a JSON integer');
  assert.equal((await viewer('/admin')).status, 404);
  const queue = await admin('/admin');
  assert.ok(queue.body.includes('Launch'));
  assert.ok(!queue.body.includes('<script>alert(1)'), 'message must be escaped');
  assert.equal((await admin('/api/campaigns/status', { id: campaignId, action: 'approve', revision: 1 })).status, 200);
});

test('rewards: server enforces time, single claim, ownership and view limit', async () => {
  const a = (await viewer('/api/views/start', { campaignId })).body.viewId;
  const b = (await viewer2('/api/views/start', { campaignId })).body.viewId;
  assert.equal((await viewer('/api/views/complete', { viewId: a })).status, 409, 'too early');
  await rewind(a);
  await rewind(b);
  assert.equal((await viewer2('/api/views/complete', { viewId: a })).status, 404, "someone else's view");
  const results = await Promise.all([
    viewer('/api/views/complete', { viewId: a }),
    viewer('/api/views/complete', { viewId: a }),
    viewer2('/api/views/complete', { viewId: b }),
  ]);
  assert.equal(results.filter((r) => r.status === 200).length, 1, 'view_limit is 1');
  const total = await db.query('SELECT count(*)::int AS n, sum(points)::int AS p FROM point_ledger l JOIN ad_views v ON v.id=l.view_id WHERE v.campaign_id=$1', [campaignId]);
  assert.deepEqual(total.rows[0], { n: 1, p: 7 });
  await assert.rejects(db.query('DELETE FROM point_ledger'), /append-only/);
});

test('wallet: a real signature verifies once and cannot be taken over', async () => {
  const wallet = privateKeyToAccount(generatePrivateKey());
  const ask = (who) => who('/api/wallet/challenge', { address: wallet.address, chainId: '0x89' });
  const first = (await ask(viewer)).body;
  const other = privateKeyToAccount(generatePrivateKey());
  assert.equal((await viewer('/api/wallet/verify', { challengeId: first.challengeId, signature: await other.signMessage({ message: first.message }) })).status, 400);
  const second = (await ask(viewer)).body;
  const signature = await wallet.signMessage({ message: second.message });
  assert.equal((await viewer2('/api/wallet/verify', { challengeId: second.challengeId, signature })).status, 409, 'wrong user');
  assert.equal((await viewer('/api/wallet/verify', { challengeId: second.challengeId, signature })).status, 200);
  assert.equal((await viewer('/api/wallet/verify', { challengeId: second.challengeId, signature })).status, 409, 'replay');
  const third = (await ask(viewer2)).body;
  assert.equal((await viewer2('/api/wallet/verify', { challengeId: third.challengeId, signature: await wallet.signMessage({ message: third.message }) })).status, 409);
});

test('login is rate limited and pages require sign-in', async () => {
  let status;
  for (let i = 0; i < 11; i++) status = (await client()('/api/auth/login', { email: `x-${run}@example.test`, password: 'nope' })).status;
  assert.equal(status, 429);
  const storedRateLimitKeys = await db.query('SELECT key FROM rate_limits');
  assert.ok(storedRateLimitKeys.rows.every((row) => /^[0-9a-f]{64}$/.test(row.key)), 'rate-limit keys are HMAC digests, not raw email/IP values');
  for (const path of ['/earn', '/advertise', '/admin', '/wallet']) assert.equal((await client()(path)).status, 307, path);
});

test('recovery, password change and account closure', async () => {
  const email = `rec-${run}@example.test`;
  const user = client();
  const { recoveryCode } = (await user('/api/auth/signup', { email, password: 'correct-horse-battery' })).body;
  const reset = (code) => client()('/api/auth/recover', { email, code, password: 'a-brand-new-password' });
  assert.equal((await reset('wrong-code')).status, 401);
  assert.equal((await reset(recoveryCode)).status, 200);
  assert.equal((await reset(recoveryCode)).status, 401, 'single use');
  assert.equal((await user('/earn')).status, 307, 'old session ended');
  assert.equal((await user('/api/auth/login', { email, password: 'a-brand-new-password' })).status, 200);
  const act = (body) => user('/api/account', { current: 'a-brand-new-password', ...body });
  assert.equal((await act({ action: 'admin', code: 'x'.repeat(30) })).status, 400, 'no runtime admin setup');
  assert.equal((await user('/api/account', { action: 'close', current: 'nope' })).status, 401);
  assert.equal((await act({ action: 'close' })).status, 200);
  assert.equal((await db.query("SELECT 1 FROM audit_events WHERE actor_id=(SELECT id FROM users WHERE email LIKE 'closed-%@invalid' ORDER BY closed_at DESC LIMIT 1) AND action='account.close'")).rowCount, 1);
  assert.equal((await user('/api/auth/login', { email, password: 'a-brand-new-password' })).status, 401);
});

test('regressions: closure ends all sessions, takedown works, bad input is not a 500', async () => {
  await db.query('DELETE FROM rate_limits');
  const email = `reg-${run}@example.test`;
  const phone = client();
  const laptop = client();
  await phone('/api/auth/signup', { email, password: 'correct-horse-battery', role: 'advertiser' });
  await laptop('/api/auth/login', { email, password: 'correct-horse-battery' });
  const queued = (await phone('/api/campaigns', draft)).body.id;
  await phone('/api/campaigns/status', { id: queued, action: 'submit' });
  assert.equal((await phone('/api/account', { action: 'close', current: 'correct-horse-battery' })).status, 200);
  assert.equal((await laptop('/advertise')).status, 307, 'other device signed out');
  assert.equal((await db.query('SELECT status FROM campaigns WHERE id=$1', [queued])).rows[0].status, 'rejected');
  const closed = (await db.query("SELECT email FROM users WHERE closed_at IS NOT NULL ORDER BY closed_at DESC LIMIT 1")).rows[0].email;
  assert.equal((await client()('/api/auth/login', { email: closed, password: 'anything-at-all' })).status, 401);
  assert.equal((await client()('/api/auth/login', { email: 'a\u0000b@x.test', password: 'x' })).status, 400);

  const live = (await advertiser('/api/campaigns', draft)).body.id;
  await advertiser('/api/campaigns/status', { id: live, action: 'submit' });
  await admin('/api/campaigns/status', { id: live, action: 'approve', revision: 1 });
  assert.equal((await advertiser('/api/campaigns/status', { id: live, action: 'takedown', reason: 'x' })).status, 403);
  assert.equal((await admin('/api/campaigns/status', { id: live, action: 'takedown' })).status, 400, 'reason required');
  assert.equal((await admin('/api/campaigns/status', { id: live, action: 'takedown', reason: 'Misleading claim' })).status, 200);
  assert.equal((await viewer('/api/views/start', { campaignId: live })).status, 409);
  assert.ok((await advertiser('/advertise')).body.includes('Misleading claim'));
  assert.equal((await advertiser('/api/campaigns/status', { id: live, action: 'revise' })).status, 200);
});

test('drafts can be edited by their owner only, and approved campaigns cannot', async () => {
  const id = (await advertiser('/api/campaigns', draft)).body.id;
  assert.equal((await advertiser('/api/campaigns', { ...draft, id, name: 'Edited' })).status, 200);
  assert.equal((await db.query('SELECT name FROM campaigns WHERE id=$1', [id])).rows[0].name, 'Edited');
  await db.query('DELETE FROM rate_limits');
  const rival = await account('rival', 'advertiser');
  assert.equal((await rival('/api/campaigns', { ...draft, id })).status, 409);
  await advertiser('/api/campaigns/status', { id, action: 'submit' });
  assert.equal((await advertiser('/api/campaigns', { ...draft, id, message: 'swapped after submit' })).status, 409);
});

test('reports need a real view; admin sees them; pages carry a script nonce', async () => {
  await db.query('DELETE FROM rate_limits');
  const id = (await advertiser('/api/campaigns', { ...draft, viewLimit: 5 })).body.id;
  await advertiser('/api/campaigns/status', { id, action: 'submit' });
  await admin('/api/campaigns/status', { id, action: 'approve', revision: 1 });
  assert.equal((await viewer('/api/campaigns/report', { id, reason: 'Scam' })).status, 409, 'never opened');
  await viewer('/api/views/start', { campaignId: id });
  assert.equal((await viewer('/api/campaigns/report', { id, reason: 'Looks like a scam' })).status, 200);
  assert.equal((await viewer('/api/campaigns/report', { id, reason: 'Still a scam' })).status, 200);
  const page = await admin('/admin');
  assert.ok(page.body.includes('Still a scam'));
  assert.ok(page.body.includes('campaign.approve'), 'activity log');
  const response = await fetch(`${BASE}/login`);
  const nonce = response.headers.get('content-security-policy').match(/'nonce-([^']+)'/)[1];
  assert.doesNotMatch(response.headers.get('content-security-policy'), /script-src[^;]*unsafe-inline/);
  const scripts = (await response.text()).match(/<script[^>]*>/gi);
  assert.ok(scripts.length && scripts.every((s) => s.includes(`nonce="${nonce}"`)), 'every script has the nonce');
});

test('two ads cannot be watched in the same seconds', async () => {
  await db.query('DELETE FROM rate_limits');
  const watcher = await account('parallel', 'viewer');
  const ids = [];
  for (let i = 0; i < 2; i++) {
    const id = (await advertiser('/api/campaigns', { ...draft, viewLimit: 5 })).body.id;
    await advertiser('/api/campaigns/status', { id, action: 'submit' });
    await admin('/api/campaigns/status', { id, action: 'approve', revision: 1 });
    ids.push((await watcher('/api/views/start', { campaignId: id })).body.viewId);
  }
  await rewind(ids[0]);
  await rewind(ids[1]);
  const both = await Promise.all(ids.map((viewId) => watcher('/api/views/complete', { viewId })));
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  // Once a full viewing time has passed since that reward, the second one counts.
  await db.query("UPDATE ad_views SET completed_at = completed_at - interval '1 minute' WHERE id = ANY($1) AND completed_at IS NOT NULL", [ids]);
  assert.equal((await watcher('/api/views/complete', { viewId: ids[both.findIndex((r) => r.status !== 200)] })).status, 200);
});

test('a stale review page cannot approve a resubmission, and the queue is capped per advertiser', async () => {
  await db.query('DELETE FROM rate_limits');
  const owner = await account('queue', 'advertiser');
  const make = async () => (await owner('/api/campaigns', draft)).body.id;
  const act = (who, id, action, extra = {}) => who('/api/campaigns/status', { id, action, ...extra });
  const id = await make();
  await act(owner, id, 'submit');
  await act(admin, id, 'reject', { revision: 1, reason: 'Fix it' });
  await act(owner, id, 'revise');
  await owner('/api/campaigns', { ...draft, id, message: 'changed' });
  await act(owner, id, 'submit');
  assert.equal((await act(admin, id, 'approve')).status, 400, 'revision required');
  assert.equal((await act(admin, id, 'approve', { revision: 1 })).status, 409, 'stale');
  assert.equal((await act(admin, id, 'approve', { revision: 2 })).status, 200);
  const ids = [];
  for (let i = 0; i < 7; i++) ids.push(await make());
  const statuses = (await Promise.all(ids.map((x) => act(owner, x, 'submit')))).map((r) => r.status);
  assert.equal(statuses.filter((x) => x === 200).length, 5);
});

test('password change replaces the recovery code; bad links and huge bodies are refused', async () => {
  await db.query('DELETE FROM rate_limits');
  const email = `pw-${run}@example.test`;
  const user = client();
  const { recoveryCode } = (await user('/api/auth/signup', { email, password: 'correct-horse-battery' })).body;
  const changed = await user('/api/account', { action: 'password', current: 'correct-horse-battery', password: 'another-good-password' });
  assert.equal(changed.status, 200);
  assert.notEqual(changed.body.recoveryCode, recoveryCode);
  const reset = (code) => client()('/api/auth/recover', { email, code, password: 'a-brand-new-password' });
  assert.equal((await reset(recoveryCode)).status, 401);
  assert.equal((await reset(changed.body.recoveryCode)).status, 200);
  assert.equal((await advertiser('/api/campaigns', { ...draft, link: 'https://good.example@evil.example/' })).status, 400);
  assert.equal((await client()('/api/auth/login', { email, password: 'x'.repeat(20_000) })).status, 413);
});

test('network reward cap blocks new views before a viewer wastes time', async () => {
  await db.query('DELETE FROM rate_limits');
  const id = (await advertiser('/api/campaigns', { ...draft, viewLimit: 10 })).body.id;
  await advertiser('/api/campaigns/status', { id, action: 'submit' });
  await admin('/api/campaigns/status', { id, action: 'approve', revision: 1 });
  const secret = process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL;
  const key = createHmac('sha256', secret).update('earn-ip:203.0.113.88').digest('hex');
  await db.query('INSERT INTO rate_limits (key, hits, window_start) VALUES ($1, 200, now())', [key]);
  assert.equal((await viewer('/api/views/start', { campaignId: id }, BASE, '203.0.113.88')).status, 429);
});


test('wallet challenge creation is capped across accounts on one trusted network', async () => {
  const signupIp = '203.0.113.88';
  const sharedWalletIp = '203.0.113.89';
  const wallet = privateKeyToAccount(generatePrivateKey());
  const users = [];
  for (let i = 0; i < 4; i++) {
    const call = client();
    const email = `wallet-flood-${i}-${run}@example.test`;
    const result = await call('/api/auth/signup', { email, password: 'correct-horse-battery', role: 'viewer' }, BASE, signupIp);
    assert.equal(result.status, 200, JSON.stringify(result.body));
    users.push(call);
  }
  for (const user of users.slice(0, 3)) {
    for (let i = 0; i < 20; i++) {
      const result = await user('/api/wallet/challenge', { address: wallet.address, chainId: '0x1' }, BASE, sharedWalletIp);
      assert.equal(result.status, 200, `challenge ${i + 1} should pass before the network cap`);
    }
  }
  assert.equal(
    (await users[3]('/api/wallet/challenge', { address: wallet.address, chainId: '0x1' }, BASE, sharedWalletIp)).status,
    429,
    'a fourth account cannot bypass the shared-network challenge cap',
  );
});


test('account verification rejects overlong current passwords rather than truncating them', async () => {
  const call = client();
  const email = `long-password-${run}@example.test`;
  const password = 'p'.repeat(200);
  const signup = await call('/api/auth/signup', { email, password, role: 'viewer' });
  assert.equal(signup.status, 200, JSON.stringify(signup.body));
  assert.equal(
    (await call('/api/account', { action: 'recovery', current: password + 'x' })).status,
    401,
    'a valid 200-character prefix with appended characters must not be accepted',
  );
  assert.equal((await call('/api/account', { action: 'recovery', current: password })).status, 200);
});

test('signup takes real email addresses and the wallet message has real line breaks', async () => {
  await db.query('DELETE FROM rate_limits');
  const call = client();
  const signup = (email) => call('/api/auth/signup', { email, password: 'correct-horse-battery' });
  assert.equal((await signup('no-at-sign')).status, 400);
  assert.equal((await signup('two words@example.com')).status, 400);
  const email = `sam.smith+s-${run}@sales.example.com`;
  assert.equal((await signup(email)).status, 200);
  const wallet = privateKeyToAccount(generatePrivateKey());
  const { message } = (await call('/api/wallet/challenge', { address: wallet.address, chainId: '0x1' })).body;
  assert.equal(message.split('\n').length, 9);
  assert.ok(!message.includes('\\n'));
  assert.ok(!message.includes(email), 'wallet challenge must not disclose the account email');
});

test('an advertiser can withdraw a submission, and it cannot then be approved', async () => {
  const owner = await account('withdraw', 'advertiser');
  const id = (await owner('/api/campaigns', draft)).body.id;
  const set = (who, action, extra = {}) => who('/api/campaigns/status', { id, action, ...extra });
  assert.equal((await set(owner, 'withdraw')).status, 409, 'a draft has nothing to withdraw');
  assert.equal((await set(owner, 'submit')).status, 200);
  assert.equal((await set(advertiser, 'withdraw')).status, 409, "someone else's campaign");
  assert.deepEqual((await set(owner, 'withdraw')).body, { status: 'draft' });
  assert.equal((await set(admin, 'approve', { revision: 1 })).status, 409);
  assert.equal((await set(owner, 'submit')).status, 200);
  assert.equal((await set(admin, 'approve', { revision: 1 })).status, 409, 'the earlier submission is stale');
  assert.equal((await set(admin, 'approve', { revision: 2 })).status, 200);
});

test('old reports are marked after a resubmission, and live campaigns stay listed first', async () => {
  const owner = await account('history', 'advertiser');
  const reporter = await account('reporter', 'viewer');
  const id = (await owner('/api/campaigns', { ...draft, name: 'Reported', viewLimit: 5 })).body.id;
  const set = (who, action, extra = {}) => who('/api/campaigns/status', { id, action, ...extra });
  await set(owner, 'submit');
  await set(admin, 'approve', { revision: 1 });
  await reporter('/api/views/start', { campaignId: id });
  assert.equal((await reporter('/api/campaigns/report', { id, reason: 'misleading' })).status, 200);
  // React separates text and values with comments in the server HTML.
  const text = async () => (await admin('/admin')).body.replaceAll('<!-- -->', '');
  assert.ok(!(await text()).includes('1 of these were first sent'));
  for (const [who, action, extra] of [[admin, 'takedown', { reason: 'fix it' }], [owner, 'revise'], [owner, 'submit'], [admin, 'approve', { revision: 2 }]]) {
    assert.equal((await set(who, action, extra)).status, 200, action);
  }
  assert.ok((await text()).includes('1 of these were first sent'));

  await owner('/api/campaigns', { ...draft, name: 'NewerDraft' });
  const page = (await owner('/advertise')).body;
  assert.ok(page.indexOf('Reported') < page.indexOf('NewerDraft'));
});

test('drafts can be deleted by their owner, and nothing else can', async () => {
  await db.query('DELETE FROM rate_limits');

  const owner = await account('deleter', 'advertiser');
  const id = (await owner('/api/campaigns', { ...draft, name: 'Unwanted' })).body.id;
  const set = (who, action) => who('/api/campaigns/status', { id, action });
  assert.equal((await set(advertiser, 'delete')).status, 409, "someone else's draft");
  assert.equal((await set(owner, 'delete')).status, 200);
  assert.equal((await set(owner, 'submit')).status, 409);
  assert.equal((await owner('/api/campaigns', { ...draft, id })).status, 409, 'a deleted draft cannot be edited');
  assert.ok(!(await owner('/advertise')).body.includes('Unwanted'));
  assert.equal((await owner('/api/account', { action: 'close', current: 'correct-horse-battery' })).status, 200);
  assert.equal((await db.query('SELECT status FROM campaigns WHERE id=$1', [id])).rows[0].status, 'deleted');
});

test('payment records: only an admin credits them, once, and the ledger balances', async () => {
  await db.query('DELETE FROM rate_limits');
  const owner = await account('payer', 'advertiser');
  const pay = (body) => owner('/api/payments', body);
  assert.equal((await viewer('/api/payments', { amount: 5, reference: 'x' })).status, 403);
  assert.equal((await pay({ amount: -5, reference: 'x' })).status, 400);
  const first = (await pay({ amount: 5000, reference: `REF-${run}` })).body.id;
  const copy = (await pay({ amount: 5000, reference: `ref-${run}` })).body.id;
  const set = (who, id, action, reason) => who('/api/payments/status', { id, action, reason });
  assert.equal((await set(owner, first, 'received')).status, 403);
  assert.equal((await set(admin, first, 'refund', 'no')).status, 409, 'nothing to refund yet');
  const both = await Promise.all([set(admin, first, 'received'), set(admin, first, 'received')]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await set(admin, copy, 'received')).status, 409, 'same bank reference');
  assert.ok((await owner('/advertise')).body.replaceAll('<!-- -->', '').includes('GY$5,000</b>'));
  const sums = () => db.query('SELECT count(*)::int AS n, coalesce(sum(amount_gyd),0)::int AS total FROM money_entries WHERE payment_id=$1', [first]).then((r) => r.rows[0]);
  assert.deepEqual(await sums(), { n: 2, total: 0 });
  assert.equal((await set(admin, first, 'refund', 'returned')).status, 200);
  assert.deepEqual(await sums(), { n: 4, total: 0 });
  await assert.rejects(db.query('DELETE FROM money_entries'), /append-only/);
  await assert.rejects(db.query("UPDATE sponsor_payments SET status='received' WHERE id=$1", [first]), /cannot go from/);
});

test('signed-in people are sent from the sign-in page to their own area', async () => {
  await db.query('DELETE FROM rate_limits');
  for (const [role, home] of [['viewer', '/earn'], ['advertiser', '/advertise']]) {
    const person = await account(`home-${role}`, role);
    assert.equal((await person('/login')).status, 307);
    assert.ok((await person('/')).body.includes(`href="${home}"`));
  }
  assert.equal((await client()('/login')).status, 200);
});

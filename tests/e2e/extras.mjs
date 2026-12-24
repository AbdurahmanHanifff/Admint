// Optional features switched on, with local stand-ins for the outside services.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import pg from 'pg';

const PORT = 3124;
const BASE = `http://localhost:${PORT}`;
const run = Date.now();
const human = { 'cf-turnstile-response': 'human' };
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const mails = [];
let clientNumber = 0;
let checkerDown = false;
let checkerHostname = 'localhost';
let server, stub;

before(async () => {
  await db.connect();
  await db.query('DELETE FROM rate_limits');
  stub = createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      if (req.url === '/siteverify') {
        const form = new URLSearchParams(raw);
        const success = form.get('secret') === 'test-secret' && form.get('response') === 'human';
        res.writeHead(checkerDown ? 500 : 200).end(JSON.stringify({ success, hostname: checkerHostname }));
        return;
      }
      mails.push(JSON.parse(raw));
      res.writeHead(200).end('{}');
    });
  });
  await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve));
  const outside = `http://127.0.0.1:${stub.address().port}`;
  server = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], {
    env: {
      ...process.env, DATABASE_URL: process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL, APP_ORIGIN: BASE,
      RESEND_API_KEY: 'test-key', MAIL_FROM: 'AdMint <no-reply@example.test>', MAIL_API_URL: `${outside}/mail`,
      TURNSTILE_SITE_KEY: 'test-site', TURNSTILE_SECRET_KEY: 'test-secret', TURNSTILE_VERIFY_URL: `${outside}/siteverify`,
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  for (let i = 0; i < 100; i++) {
    if (await fetch(`${BASE}/api/health`).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('server did not start');
});
after(async () => { server?.kill(); stub?.close(); await db.end(); });

function client() {
  let cookie = '';
  // The test server trusts this header; give each simulated client a stable, distinct address.
  // Otherwise every client appears as "unknown" and unrelated signup tests exhaust one IP quota.
  const ip = `198.51.100.${++clientNumber}`;
  return async (path, body) => {
    const r = await fetch(BASE + path, {
      method: body ? 'POST' : 'GET',
      redirect: 'manual',
      headers: { cookie, 'x-test-client-ip': ip, ...(body ? { origin: BASE, 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const text = await r.text();
    return { status: r.status, headers: r.headers, body: r.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
  };
}

async function mailTo(email, path, previousToken) {
  for (let i = 0; i < 50; i++) {
    const mail = mails.findLast((m) => m.to[0] === email && m.text.includes(`${BASE}/${path}#`));
    const token = mail?.text.match(/#([\w-]+)/)?.[1];
    if (token && token !== previousToken) return token;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`no ${path} email for ${email}`);
}

test('earning needs a confirmed email, and the link works once', async () => {
  const email = `verify-${run}@example.test`;
  const user = client();
  assert.equal((await user('/api/auth/signup', { email, password: 'correct-horse-battery', ...human })).status, 200);
  const token = await mailTo(email, 'verify');
  const start = () => user('/api/views/start', { campaignId: '00000000-0000-0000-0000-000000000000' });
  assert.equal((await start()).status, 403);
  assert.ok((await user('/earn')).body.includes('Confirm your email'));
  assert.equal((await client()('/api/auth/reset', { token, password: 'a-brand-new-password' })).status, 400, 'a verify link cannot reset a password');
  assert.equal((await client()('/api/auth/verify', { token })).status, 200);
  assert.equal((await client()('/api/auth/verify', { token })).status, 400, 'single use');
  assert.equal((await start()).status, 409, 'past the email gate');
});

test('password reset by email: same answer for strangers, single use, ends old sessions', async () => {
  const email = `reset-${run}@example.test`;
  const user = client();
  await user('/api/auth/signup', { email, password: 'correct-horse-battery', ...human });
  const known = await client()('/api/auth/reset-request', { email, ...human });
  const unknown = await client()('/api/auth/reset-request', { email: `nobody-${run}@example.test`, ...human });
  assert.deepEqual([known.status, known.body], [unknown.status, unknown.body]);
  const token = await mailTo(email, 'reset');
  assert.ok(!mails.some((m) => m.to[0].startsWith('nobody-')));
  assert.equal((await client()('/api/auth/verify', { token })).status, 400, 'a reset link cannot confirm');
  const reset = () => client()('/api/auth/reset', { token, password: 'a-brand-new-password' });
  const done = await reset();
  assert.equal(done.status, 200);
  assert.ok(done.body.recoveryCode);
  assert.equal((await reset()).status, 400);
  assert.equal((await user('/earn')).status, 307, 'old session ended');
  assert.equal((await client()('/api/auth/login', { email, password: 'a-brand-new-password' })).status, 200);
});

test('an expired link is refused', async () => {
  const email = `old-${run}@example.test`;
  await client()('/api/auth/signup', { email, password: 'correct-horse-battery', ...human });
  const token = await mailTo(email, 'verify');
  await db.query("UPDATE email_tokens SET expires_at = now() - interval '1 minute' WHERE user_id=(SELECT id FROM users WHERE email=$1)", [email]);
  assert.equal((await client()('/api/auth/verify', { token })).status, 400);
});

test('sign-up and reset requests need the human check, and fail closed', async () => {
  await db.query('DELETE FROM rate_limits');
  const email = `bot-${run}@example.test`;
  const signup = (extra) => client()('/api/auth/signup', { email, password: 'correct-horse-battery', ...extra });
  assert.equal((await signup({})).status, 400);
  assert.equal((await signup({ 'cf-turnstile-response': 'robot' })).status, 400);
  assert.equal((await client()('/api/auth/reset-request', { email })).status, 400);
  checkerDown = true;
  assert.equal((await signup(human)).status, 503);
  checkerDown = false;
  checkerHostname = 'attacker.example';
  assert.equal((await signup(human)).status, 400, 'a valid token for another hostname must be rejected');
  checkerHostname = 'localhost';
  assert.equal((await db.query('SELECT 1 FROM users WHERE email=$1', [email])).rowCount, 0);
  assert.equal((await signup(human)).status, 200);
  const policy = (await client()('/login')).headers.get('content-security-policy');
  assert.match(policy, /frame-src 'self' https:\/\/challenges\.cloudflare\.com/);
});


test('resending email verification invalidates the previous link', async () => {
  const email = `resend-${run}@example.test`;
  const user = client();
  const signup = await user('/api/auth/signup', { email, password: 'correct-horse-battery', ...human });
  assert.equal(signup.status, 200, JSON.stringify(signup.body));
  const first = await mailTo(email, 'verify');
  const resent = await user('/api/auth/resend', {});
  assert.equal(resent.status, 200, JSON.stringify(resent.body));
  const second = await mailTo(email, 'verify');
  assert.notEqual(first, second);
  const count = await db.query(
    "SELECT count(*)::int AS n FROM email_tokens WHERE user_id=(SELECT id FROM users WHERE email=$1) AND purpose='verify'",
    [email],
  );
  assert.equal(count.rows[0].n, 1, 'only the latest verification token remains active');
  assert.equal((await client()('/api/auth/verify', { token: first })).status, 400);
  assert.equal((await client()('/api/auth/verify', { token: second })).status, 200);
});


test('a new password-reset email invalidates the previous reset link', async () => {
  const email = `reset-rotate-${run}@example.test`;
  const signup = await client()('/api/auth/signup', { email, password: 'correct-horse-battery', ...human });
  assert.equal(signup.status, 200, JSON.stringify(signup.body));
  const firstRequest = await client()('/api/auth/reset-request', { email, ...human });
  assert.equal(firstRequest.status, 200, JSON.stringify(firstRequest.body));
  const first = await mailTo(email, 'reset');
  const secondRequest = await client()('/api/auth/reset-request', { email, ...human });
  assert.equal(secondRequest.status, 200, JSON.stringify(secondRequest.body));
  const second = await mailTo(email, 'reset', first);
  assert.notEqual(first, second);
  const count = await db.query(
    "SELECT count(*)::int AS n FROM email_tokens WHERE user_id=(SELECT id FROM users WHERE email=$1) AND purpose='reset'",
    [email],
  );
  assert.equal(count.rows[0].n, 1);
  assert.equal((await client()('/api/auth/reset', { token: first, password: 'a-brand-new-password' })).status, 400);
  assert.equal((await client()('/api/auth/reset', { token: second, password: 'a-brand-new-password' })).status, 200);
});

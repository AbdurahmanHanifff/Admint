import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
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
  const config = source('proxy.ts');
  for (const directive of ["default-src 'self'","object-src 'none'","frame-ancestors 'none'","base-uri 'self'","form-action 'self'"]) assert.ok(config.includes(directive),directive);
  assert.match(config,/Content-Security-Policy/);
});


test('local Node runtime matches the CI Node major version', () => {
  assert.equal(source('.nvmrc').trim() ,'26');
  assert.equal(pkg.engines.node,'26.x');
});

test('README states the app is test mode with no payouts', () => { const readme = source('README.md'); assert.match(readme,/test mode/i); assert.match(readme,/does not.*send cryptocurrency/i); });
test('wallet UI signs messages only and never sends transactions', () => { const wallet = source('components/wallet-connect.tsx'); assert.match(wallet,/personal_sign/); assert.doesNotMatch(wallet,/eth_sendTransaction|eth_signTransaction|eth_signTypedData/); });


test('global CSS side-effect imports have an ambient module declaration', () => {
  const cssTypes = source('types/assets.d.ts');
  assert.ok(cssTypes.includes("declare module '*.css' {}"));
});


test('hosted install prepares the ignored Supabase TLS certificate', () => {
  const script = source('scripts/hosted-install.sh');
  assert.match(script,/npm ci/);
  assert.match(script,/npm run verify/);
  assert.match(script,/npm test/);
  assert.match(script,/npm run typecheck/);
  assert.match(script,/npm audit --audit-level=high/);
  assert.match(script,/mkdir -p certs/);
  assert.match(script,/certs\/db-ca\.crt/);
  assert.match(script,/BEGIN CERTIFICATE/);
  assert.match(source('.gitignore'),/^certs\//m);
});


test('Next.js 16 request proxy uses the current proxy convention', () => {
  const proxy = source('proxy.ts');
  assert.ok(proxy.includes('export function proxy('));
  assert.match(proxy,/content-security-policy/);
  assert.match(proxy,/nonce-/);
  assert.ok(!existsSync('middleware.ts'), 'deprecated middleware convention is removed');
});

test('password verification rejects malformed stored hashes safely', () => {
  const auth = source('lib/auth.ts');
  assert.match(auth, /!\/\^\[0-9a-f\]\{32\}\$\/i\.test\(salt/);
  assert.match(auth, /!\/\^\[0-9a-f\]\{128\}\$\/i\.test\(hash/);
});

test('logout clears the browser cookie even if session revocation fails', () => {
  const auth = source('lib/auth.ts');
  assert.match(auth, /finally\s*\{\s*\/\/ Clear the browser cookie[\s\S]*?jar\.set\(COOKIE, ''/);
  assert.match(auth, /maxAge:\s*0/);
});

test('wallet verification and unlink operations are rate limited and unlink is audited', () => {
  const verify = source('app/api/wallet/verify/route.ts');
  const unlink = source('app/api/wallet/unlink/route.ts');
  assert.match(verify, /wallet-verify:/);
  assert.match(verify, /wallet-verify-ip:/);
  assert.match(unlink, /wallet-unlink:/);
  assert.match(unlink, /wallet\.unlink/);
  assert.match(unlink, /isEvmAddress\(address\)/);
});

test('production sessions use a Secure host-only cookie with no insecure override', () => {
  const auth = source('lib/auth.ts');
  assert.match(auth, /__Host-admint_session/);
  assert.match(auth, /secure:\s*process\.env\.NODE_ENV\s*===\s*'production'/);
  assert.doesNotMatch(auth, /INSECURE_COOKIES/);
  assert.doesNotMatch(source('tests/e2e/flow.mjs'), /INSECURE_COOKIES/);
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

test('POST origin checks compare full scheme, host, and port', () => {
  const api = source('lib/api.ts');
  assert.match(api, /new URL\(request\.url\)\.origin/);
  assert.match(api, /new URL\(origin\)\.origin !== expectedOrigin/);
});

test('sponsor links require HTTPS and reject embedded credentials', () => {
  const api = source('app/api/campaigns/route.ts');
  assert.match(api, /destination\.protocol !== 'https:'/);
  assert.match(api, /destination\.username/);
  assert.match(api, /destination\.password/);
});

test('health endpoint reports unavailable database status as 503 without caching', () => {
  const route = source('app/api/health/route.ts');
  assert.match(route, /status:\s*database\s*\?\s*'prototype'\s*:\s*'unavailable'/);
  assert.match(route, /status:\s*database\s*\?\s*200\s*:\s*503/);
  assert.match(route, /Cache-Control/);
  assert.doesNotMatch(route, /detail\.message/);
});

test('runtime and framework dependencies are pinned to security-patched versions', () => {
  assert.equal(pkg.engines.node, '26.x');
  assert.equal(pkg.dependencies.next, '16.5.3');
  assert.equal(pkg.dependencies.react, '19.3.1');
  assert.equal(pkg.dependencies['react-dom'], '19.3.1');
  assert.equal(pkg.devDependencies.typescript, '7.1.2');
});

test('CI and Vercel install scripts use lockfile-driven installs', () => {
  assert.match(source('.github/workflows/ci.yml'), /npm ci/);
  assert.match(source('scripts/hosted-install.sh'), /npm ci/);
});

test('production responses include HSTS', () => {
  assert.match(source('next.config.ts'), /Strict-Transport-Security/);
});

test('admin route denies anonymous and non-admin users before private queries', () => {
  const page = source('app/admin/page.tsx');
  assert.match(page, /await currentUser\(\)/);
  assert.match(page, /if \(!user\) redirect\('\/login'\)/);
  assert.match(page, /if \(user\.role !== 'admin'\) notFound\(\)/);
  assert.ok(page.indexOf("if (!user) redirect('/login')") < page.indexOf('db().query'));
  assert.ok(page.indexOf("if (user.role !== 'admin') notFound()") < page.indexOf('db().query'));
});

test('CSP grants inline style tags by nonce instead of unsafe-inline', () => {
  const proxy = source('proxy.ts');
  assert.match(proxy, /style-src 'self' 'nonce-\$\{nonce\}'/);
  assert.doesNotMatch(proxy, /style-src[^\n]*unsafe-inline/);
});

test('API request parsing enforces a streaming byte limit and avoids raw error logging', () => {
  const api = source('lib/api.ts');
  assert.match(api, /const MAX_BODY_BYTES = 10_000/);
  assert.match(api, /request\.body\.getReader\(\)/);
  assert.match(api, /total > MAX_BODY_BYTES/);
  assert.match(api, /new TextDecoder\('utf-8', \{ fatal: true \}\)/);
  assert.match(api, /api request failed', detail\.code \?\? detail\.name/);
  assert.doesNotMatch(api, /console\.error\(error\)/);
});

test('hosted database grants avoid unnecessary destructive permissions', () => {
  const grants = source('db/deploy/supabase_app_role.sql');
  const migration = source('db/migrations/005_app_role_least_privilege.sql');
  const roleTest = source('scripts/test-app-role.sh');
  assert.match(grants, /GRANT INSERT \(email, password_hash, role\) ON users TO admint_app/);
  assert.match(grants, /GRANT SELECT \(id, email, role, password_hash, closed_at\) ON users TO admint_app/);
  assert.match(grants, /GRANT SELECT ON campaigns TO admint_app/);
  assert.match(grants, /GRANT INSERT \(name, message, link, duration_seconds, reward_points, view_limit, owner_id\) ON campaigns TO admint_app/);
  assert.match(grants, /GRANT SELECT ON ad_views TO admint_app/);
  assert.match(grants, /GRANT INSERT \(user_id, campaign_id\) ON ad_views TO admint_app/);
  assert.match(grants, /GRANT SELECT ON campaign_reports TO admint_app/);
  assert.match(grants, /GRANT INSERT \(campaign_id, user_id, reason\) ON campaign_reports TO admint_app/);
  assert.match(grants, /GRANT SELECT, DELETE ON sessions/);
  assert.match(grants, /GRANT INSERT \(token_hash, user_id, expires_at\) ON sessions/);
  assert.match(grants, /GRANT SELECT ON point_ledger/);
  assert.match(grants, /GRANT INSERT \(user_id, view_id, points\) ON point_ledger/);
  assert.match(grants, /GRANT SELECT ON audit_events/);
  assert.match(grants, /GRANT INSERT \(actor_id, action, target_id\) ON audit_events/);
  assert.match(migration, /REVOKE DELETE ON public\.users, public\.campaigns, public\.ad_views, public\.campaign_reports/);
  assert.match(migration, /rate_limits_window_start_idx/);
  assert.match(migration, /wallet_challenges_expiry_idx/);
  assert.match(roleTest, /has_table_privilege\('admint_app', 'point_ledger', 'UPDATE'\)/);
  assert.match(roleTest, /admint_app is missing a required cleanup or unlink privilege/);
});

test('documentation does not advertise the removed insecure production cookie override', () => {
  assert.doesNotMatch(source('.env.example'), /INSECURE_COOKIES/);
  assert.match(source('README.md'), /Node\.js 26\.x/);
});

test('GitHub Actions use current major actions and a pinned PostgreSQL patch release', () => {
  const ci = source('.github/workflows/ci.yml');
  const security = source('.github/workflows/security.yml');
  assert.match(ci, /actions\/checkout@v7/);
  assert.match(ci, /actions\/setup-node@v7/);
  assert.match(ci, /image: postgres:16\.16/);
  assert.match(security, /actions\/checkout@v7/);
});

test('rate limit keys are HMAC-protected before database persistence', () => {
  const api = source('lib/api.ts');
  const privacy = source('app/privacy/page.tsx');
  assert.match(api, /createHmac\('sha256', process\.env\.DATABASE_URL!\)/);
  assert.match(api, /update\(key\)\.digest\('hex'\)/);
  assert.match(privacy, /HMAC-protected account, email, and IP identifiers/);
});

test('account closure delegates to the audited database function', () => {
  const account = source('app/api/account/route.ts');
  const migration = source('db/migrations/011_secure_credential_mutations.sql');
  assert.match(account, /public\.close_user_account/);
  assert.match(migration, /'account\.close'/);
  assert.match(source('scripts/make-admin.mjs'), /'admin\.claim'/);
  assert.match(source('db/migrations/012_owner_only_admin_bootstrap.sql'), /DROP FUNCTION IF EXISTS public\.claim_first_admin/);
  assert.match(migration, /pg_advisory_xact_lock\(727002\)/);
});

test('migration runner supports a separate owner connection and always releases its lock', () => {
  const migrate = source('scripts/migrate.mjs');
  assert.match(migrate, /const connectionString = process\.env\.MIGRATION_DATABASE_URL/);
  assert.doesNotMatch(migrate, /MIGRATION_DATABASE_URL \?\? process\.env\.DATABASE_URL/);
  assert.match(migrate, /SELECT pg_advisory_unlock\(727001\)/);
  assert.match(migrate, /await db\.end\(\)\.catch/);
  assert.match(migrate, /ROLLBACK/);
  assert.match(source('docs/DEPLOY.md'), /Do not configure this owner URL in the Vercel runtime/);
  assert.match(source('.github/workflows/ci.yml'), /MIGRATION_DATABASE_URL: postgres:\/\/postgres:ci-only/);
});

test('sign out always navigates after the server clears the cookie', () => {
  const component = source('components/sign-out.tsx');
  assert.match(component, /try \{[\s\S]*await send\('\/api\/auth\/logout'\)[\s\S]*finally \{[\s\S]*window\.location\.assign\('\/'\)/);
  assert.match(component, /catch \{/);
});

test('wallet removal requires confirmation and exposes request failures', () => {
  const component = source('components/unlink-wallet.tsx');
  assert.match(component, /window\.confirm\(/);
  assert.match(component, /disabled=\{busy\}/);
  assert.match(component, /role="alert"/);
});

test('every discovered API POST entry point uses the shared bounded, origin-checked handler', () => {
  const walk = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = `${directory}/${entry.name}`;
    return entry.isDirectory() ? walk(path) : entry.name === 'route.ts' ? [path] : [];
  });
  const routes = walk('app/api');
  assert.ok(routes.length > 0, 'API route inventory is not empty');
  for (const path of routes) {
    const code = source(path);
    if (code.includes('export const POST') || code.includes('export async function POST')) {
      assert.match(code, /import\s+\{[^}]*\bpost\b[^}]*\}\s+from/, `${path} imports the shared post wrapper`);
      assert.ok(code.includes('export const POST = post('), `${path} routes POST through the shared wrapper`);
    }
  }
});

test('campaign moderation uses revisions and caps pending review queue', () => {
  const route = source('app/api/campaigns/status/route.ts');
  const admin = source('app/admin/page.tsx');
  const rules = source('lib/rules.ts');
  assert.ok(route.includes('revision=$9'));
  assert.ok(route.includes('PENDING_REVIEW_CAP'));
  assert.ok(route.includes('lockUser(client, user.id)'));
  assert.ok(admin.includes('coalesce(c.submitted_at, c.created_at)'));
  assert.ok(source('components/campaign-actions.tsx').includes('revision'));
  assert.ok(rules.includes('PENDING_REVIEW_CAP = 5'));
  const migration = source('db/migrations/006_review_revision.sql','db/migrations/007_column_level_update_grants.sql');
  assert.ok(migration.includes('ADD COLUMN revision integer'));
  assert.ok(migration.includes('campaigns_review_queue_idx'));
  assert.ok(migration.includes('campaigns_pending_owner_idx'));
});

test('network reward cap is prechecked before viewing and atomically enforced at claim', () => {
  const start = source('app/api/views/start/route.ts');
  const complete = source('app/api/views/complete/route.ts');
  const rules = source('lib/rules.ts');
  assert.ok(start.includes('earn-ip:'));
  assert.ok(start.includes('rateLimitKey(`earn-ip:${ip}`)'));
  assert.ok(start.includes('EARN_PER_ADDRESS'));
  assert.ok(complete.includes('EARN_PER_ADDRESS, 86400, client'));
  assert.ok(rules.includes('EARN_PER_ADDRESS = 200'));
});

test('trusted proxy IP header is opt-in and documented', () => {
  const api = source('lib/api.ts');
  assert.ok(api.includes('process.env.CLIENT_IP_HEADER'));
  assert.ok(api.includes("import { isIP } from 'node:net'"));
  assert.ok(api.includes("raw.split(',')[0].trim()"));
  assert.ok(api.includes('return isIP(address) ? address : \'unknown\''));
  assert.ok(source('docs/THREAT_MODEL.md').includes('reverse proxy that overwrites'));
});

test('login session creation is conditional on the password hash remaining current', () => {
  const auth = source('lib/auth.ts');
  const login = source('app/api/auth/login/route.ts');
  assert.match(auth, /public\.lock_active_user\(\$2::uuid, \$4::text\)/);
  assert.match(source('db/migrations/013_user_row_locks.sql'), /closed_at IS NULL[\s\S]*password_hash = p_password_hash[\s\S]*FOR SHARE/);
  assert.match(auth, /return created\.rowCount \? token : null/);
  assert.match(login, /startSession\(user\.id, user\.password_hash\)/);
});

test('password changes and recovery rotate the single-use recovery code in their transaction', () => {
  const account = source('app/api/account/route.ts');
  const recovery = source('app/api/auth/recover/route.ts');
  assert.match(account, /public\.set_user_password_if_current/);
  assert.match(account, /issueRecoveryCode\(user\.id, client\)/);
  assert.match(recovery, /await transaction\(async \(client\)/);
  assert.match(recovery, /public\.consume_user_recovery_code/);
  assert.match(recovery, /issueRecoveryCode\(userId, client\)/);
  assert.match(recovery, /DELETE FROM sessions WHERE user_id=\$1/);
  assert.match(account, /public\.close_user_account/);
});

test('hosted database role updates are limited to required columns', () => {
  const grants = source('db/deploy/supabase_app_role.sql');
  const migration = source('db/migrations/007_column_level_update_grants.sql');
  const checks = source('scripts/test-app-role.sh');
  for (const text of [grants, migration]) {
    if (text === migration) {
      assert.match(text,/REVOKE UPDATE ON users, rate_limits, campaigns, ad_views, wallet_challenges, wallets, campaign_reports FROM admint_app/);
      assert.match(text,/REVOKE UPDATE \(%I\) ON public\.%I FROM admint_app/);
    }
    assert.match(text,/FOR column_grant IN/);
    assert.doesNotMatch(text,/GRANT UPDATE \([^)]*\) ON users TO admint_app/);
    assert.doesNotMatch(text,/GRANT UPDATE \([^)]*(?:password_hash|recovery_hash|email|closed_at)[^)]*\) ON users TO admint_app/);
    assert.match(text,/GRANT UPDATE \(hits, window_start\) ON rate_limits TO admint_app/);
    assert.match(text,/GRANT UPDATE \(started_at, completed_at\) ON ad_views TO admint_app/);
    assert.match(text,/GRANT UPDATE \(consumed_at\) ON wallet_challenges TO admint_app/);
    assert.match(text,/GRANT UPDATE \(chain_id, verified_at\) ON wallets TO admint_app/);
    assert.match(text,/GRANT UPDATE \(reason\) ON campaign_reports TO admint_app/);
    assert.doesNotMatch(text,/GRANT SELECT, INSERT, UPDATE ON users TO admint_app/);
    assert.doesNotMatch(text,/GRANT SELECT, INSERT, UPDATE ON campaigns TO admint_app/);
  }
  assert.match(grants,/REVOKE ALL ON ALL TABLES IN SCHEMA public FROM admint_app/);
  assert.match(grants,/GRANT EXECUTE ON FUNCTION public\.set_user_recovery_hash/);
  assert.match(grants,/GRANT EXECUTE ON FUNCTION public\.close_user_account/);
  assert.doesNotMatch(grants,/claim_first_admin/);
  assert.match(checks,/GRANT UPDATE ON users, rate_limits, campaigns, ad_views, wallet_challenges, wallets, campaign_reports TO admint_app/);
  assert.match(checks,/db\/migrations\/007_column_level_update_grants\.sql/);
  assert.match(checks,/has_table_privilege\('admint_app', 'users', 'UPDATE'\)/);
  assert.match(checks,/to_regprocedure/);
  assert.match(checks,/has_column_privilege\('admint_app', 'users', 'role', 'UPDATE'\)/);
  assert.match(checks,/has_column_privilege\('admint_app', 'campaigns', 'owner_id', 'UPDATE'\)/);
});

test('privacy notice accurately describes pseudonymized records retained after account closure', () => {
  const privacy = source('app/privacy/page.tsx');
  assert.match(privacy,/Campaign submissions and their moderation history, ad-view records, campaign reports, test-point ledger entries and audit events are retained/);
  assert.match(privacy,/pseudonymized, not anonymous/);
  assert.match(privacy,/does not currently perform full erasure or have an automated deletion schedule for historical records/);
  assert.match(source('db/migrations/011_secure_credential_mutations.sql'), /closed-.*id.*@invalid/);
});

test('numeric API fields reject coercion and unsafe JSON integers', () => {
  const api = source('lib/api.ts');
  assert.match(api, /typeof value !== 'number' \|\| !Number\.isSafeInteger\(value\)/);
  assert.match(api, /JSON API integers must be actual safe JSON numbers/);
});

test('wallet challenge creation is rate limited per trusted network as well as per account', () => {
  const route = source('app/api/wallet/challenge/route.ts');
  assert.match(route, /clientIp, post, rateLimit/);
  assert.match(route, /wallet-challenge-ip:/);
  assert.match(route, /rateLimit\(\`wallet:\$\{user\.id\}\`, 20, 3600\)/);
  assert.match(route, /rateLimit\(\`wallet-challenge-ip:\$\{ip\}\`, 60, 3600\)/);
});

test('admin campaign moderation actions have an account-level rate limit', () => {
  const route = source('app/api/campaigns/status/route.ts');
  assert.match(route, /admin-status:/);
  assert.match(route, /rateLimit\(\`admin-status:\$\{user\.id\}\`, 120, 3600\)/);
});

test('public schema migration protects existing objects, default ACLs and runtime role flags', () => {
  const migration = source('db/migrations/008_harden_public_schema.sql');
  const grants = source('db/deploy/supabase_app_role.sql');
  const roleTest = source('scripts/test-app-role.sh');
  assert.match(migration, /REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC/);
  assert.match(migration, /ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC/);
  assert.match(migration, /ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC/);
  assert.match(migration, /NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT/);
  assert.match(migration, /Preserve its required table grants/);
  assert.match(grants, /REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated, admint_app/);
  assert.match(roleTest, /has_schema_privilege\('admint_app', 'public', 'CREATE'\)/);
  assert.match(roleTest, /pg_auth_members/);
  assert.match(roleTest, /admint_default_acl_test/);
  assert.match(roleTest, /has_function_privilege\('authenticated', 'public\.admint_default_acl_function\(\)', 'EXECUTE'\)/);
  assert.match(roleTest, /rolinherit/);
  assert.match(source('scripts/verify-project.mjs'), /db\/migrations\/008_harden_public_schema\.sql/);
});

test('production origin configuration fails closed without an explicit HTTPS origin', () => {
  const api = source('lib/api.ts');
  assert.match(api, /NODE_ENV === 'production' && !process\.env\.APP_ORIGIN/);
  assert.match(api, /configured\?\.protocol !== 'https:'/);
  assert.match(source('docs/DEPLOY.md'), /exact public HTTPS origin \(required for production API writes\)/);
});

test('campaign form serializes numeric controls as JSON numbers', () => {
  const form = source('components/campaign-form.tsx');
  assert.match(form, /durationSeconds: Number\(fields\.durationSeconds\)/);
  assert.match(form, /rewardPoints: Number\(fields\.rewardPoints\)/);
  assert.match(form, /viewLimit: Number\(fields\.viewLimit\)/);
});

test('runtime database role is non-inheriting, non-bypass and login-enabled', () => {
  const migration = source('db/migrations/008_harden_public_schema.sql');
  const grants = source('db/deploy/supabase_app_role.sql');
  const testScript = source('scripts/test-app-role.sh');
  for (const content of [migration, grants]) {
    assert.match(content, /LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT/);
  }
  assert.match(testScript, /NOT rolcanlogin/);
  assert.match(testScript, /pg_auth_members/);
  assert.match(testScript, /has_schema_privilege\('anon', 'public', 'CREATE'\)/);
});

test('signup creates the account, recovery code and initial session atomically', () => {
  const auth = source('lib/auth.ts');
  const signup = source('app/api/auth/signup/route.ts');
  assert.match(auth, /export async function createSessionToken/);
  assert.match(auth, /export async function setSessionCookie/);
  assert.match(signup, /await transaction\(async \(client\)/);
  assert.match(signup, /issueRecoveryCode\(userId, client\)/);
  assert.match(signup, /createSessionToken\(userId, passwordHash, client\)/);
  assert.match(signup, /await setSessionCookie\(created\.sessionToken\)/);
  assert.doesNotMatch(signup, /startSession/);
});

test('login rejects excessive password length without truncation', () => {
  const login = source('app/api/auth/login/route.ts');
  assert.match(login, /body\.password\.length <= 200 \? body\.password : ''/);
  assert.doesNotMatch(login, /body\.password\.slice\(0, 200\)/);
});

test('viewer countdown keeps one timer per active ad view', () => {
  const viewer = source('components/ad-viewer.tsx');
  assert.match(viewer, /setInterval\(\(\) => \{/);
  assert.match(viewer, /Math\.max\(0, n - 1\)/);
  assert.match(viewer, /\}, \[view\]\);/);
});

test('last administrator closure and bootstrap guard are enforced and audited', () => {
  const account = source('app/api/account/route.ts');
  const page = source('app/account/page.tsx');
  const forms = source('components/account-forms.tsx');
  const script = source('scripts/make-admin.mjs');
  assert.doesNotMatch(account, /claim_first_admin|action === 'admin'/);
  assert.match(account, /The last active administrator cannot close this account/);
  assert.match(source('db/migrations/011_secure_credential_mutations.sql'), /pg_advisory_xact_lock\(727002\)/);
  assert.match(page, /canCloseAccount=/);
  assert.match(forms, /canCloseAccount/);
  assert.match(script, /MIGRATION_DATABASE_URL/);
  assert.doesNotMatch(script, /process\.env\.DATABASE_URL/);
  assert.match(script, /active administrator already exists/);
  assert.match(script, /admin\.claim/);
  assert.match(source('README.md'), /MIGRATION_DATABASE_URL=\"\$DATABASE_URL\" npm run make-admin/);
});

test('runtime user reads are column-scoped and exclude recovery hashes', () => {
  const migration = source('db/migrations/009_column_level_user_select.sql');
  const grants = source('db/deploy/supabase_app_role.sql');
  const testScript = source('scripts/test-app-role.sh');
  const health = source('app/api/health/route.ts');
  for (const content of [migration, grants]) {
    assert.match(content, /REVOKE SELECT ON public\.users FROM admint_app/);
    assert.match(content, /REVOKE SELECT \(%I\) ON public\.users FROM admint_app/);
    assert.match(content, /GRANT SELECT \(id, email, role, password_hash, closed_at\) ON public\.users TO admint_app|GRANT SELECT \(id, email, role, password_hash, closed_at\) ON users TO admint_app/);
  }
  assert.match(testScript, /GRANT SELECT \(recovery_hash, created_at\) ON users TO admint_app/);
  assert.match(testScript, /has_column_privilege\('admint_app', 'users', 'recovery_hash', 'SELECT'\)/);
  assert.match(health, /SELECT id FROM users LIMIT 1/);
  assert.match(source('scripts/verify-project.mjs'), /db\/migrations\/009_column_level_user_select\.sql/);
});

test('runtime INSERT permissions are column-scoped and admin signup is blocked in PostgreSQL', () => {
  const migration = source('db/migrations/010_column_level_insert_and_admin_guard.sql');
  const grants = source('db/deploy/supabase_app_role.sql');
  const checks = source('scripts/test-app-role.sh');
  assert.match(migration, /REVOKE INSERT ON public\.users, public\.sessions/);
  assert.match(migration, /REVOKE INSERT \(%I\) ON public\.%I FROM admint_app/);
  assert.match(migration, /GRANT INSERT \(email, password_hash, role\) ON public\.users TO admint_app/);
  assert.match(migration, /reject_admin_account_insert/);
  assert.match(migration, /Administrator accounts must be provisioned through the first-admin setup flow/);
  assert.match(grants, /GRANT INSERT \(token_hash, user_id, expires_at\) ON sessions TO admint_app/);
  assert.match(grants, /GRANT INSERT \(campaign_id, user_id, reason\) ON campaign_reports TO admint_app/);
  assert.match(checks, /has_table_privilege\('admint_app', 'users', 'INSERT'\)/);
  assert.match(checks, /admin-insert-guard@example\.test/);
  assert.match(source('scripts/verify-project.mjs'), /db\/migrations\/010_column_level_insert_and_admin_guard\.sql/);
});

test('account current-password verification does not silently truncate input', () => {
  const route = source('app/api/account/route.ts');
  const forms = source('components/account-forms.tsx');
  assert.match(route, /body\.current\.length <= 200 \? body\.current : ''/);
  assert.doesNotMatch(route, /body\.current\.slice\(0, 200\)/);
  assert.match(forms, /name="current" type="password" required maxLength=\{200\}/);
});

test('credential mutations are encapsulated in restricted SECURITY DEFINER functions', () => {
  const migration = source('db/migrations/011_secure_credential_mutations.sql');
  const grants = source('db/deploy/supabase_app_role.sql');
  const auth = source('lib/auth.ts');
  for (const name of ['set_user_recovery_hash','set_user_password_if_current','consume_user_recovery_code','close_user_account']) {
    assert.match(migration, new RegExp(`CREATE OR REPLACE FUNCTION public\\.${name}`));
    assert.match(migration, /SECURITY DEFINER/);
    assert.match(migration, /SET search_path = pg_catalog, public/);
  }
  assert.match(auth, /public\.set_user_recovery_hash/);
  assert.match(grants, /GRANT EXECUTE ON FUNCTION public\.set_user_recovery_hash/);
  assert.match(grants, /GRANT EXECUTE ON FUNCTION public\.close_user_account/);
  assert.doesNotMatch(grants, /GRANT UPDATE \([^)]*\) ON users TO admint_app/);
  assert.doesNotMatch(grants, /claim_first_admin/);
  assert.doesNotMatch(grants, /GRANT UPDATE \([^)]*(?:password_hash|recovery_hash|email|closed_at)[^)]*\) ON users TO admint_app/);
  assert.match(source('scripts/verify-project.mjs'), /011_secure_credential_mutations\.sql/);
});


test('email links are unique per account and purpose and rotate under a transaction lock', () => {
  const migration = source('db/migrations/015_unique_email_tokens.sql');
  const sender = source('lib/email-links.ts');
  assert.match(migration, /row_number\(\) OVER/);
  assert.match(migration, /PARTITION BY user_id, purpose/);
  assert.match(migration, /CREATE UNIQUE INDEX email_tokens_user_purpose_uidx/);
  assert.match(sender, /pg_advisory_xact_lock\(727004, hashtext\(\$1\)\)/);
  assert.match(sender, /DELETE FROM email_tokens WHERE user_id=\$1 AND purpose=\$2/);
});

test('Turnstile configuration fails closed and binds tokens to the application hostname', () => {
  const bot = source('lib/bot-check.ts');
  assert.match(bot, /if \(!siteKey && !secretKey\) return/);
  assert.match(bot, /if \(!siteKey \|\| !secretKey\) throw new ApiError\(503/);
  assert.match(bot, /result\.hostname\.toLowerCase\(\) !== expectedHostname\.toLowerCase\(\)/);
  assert.match(source('app/api/auth/signup/route.ts'), /new URL\(process\.env\.APP_ORIGIN \|\| request\.url\)\.hostname/);
  assert.match(source('app/api/auth/reset-request/route.ts'), /new URL\(process\.env\.APP_ORIGIN \|\| request\.url\)\.hostname/);
});


test('runtime database role cannot read raw email-link token hashes', () => {
  const grants = source('db/deploy/supabase_app_role.sql');
  const migration = source('db/migrations/015_unique_email_tokens.sql');
  const checks = source('scripts/test-app-role.sh');
  assert.match(grants, /REVOKE SELECT ON public\\.email_tokens FROM admint_app/);
  assert.match(migration, /REVOKE SELECT ON public\\.email_tokens FROM admint_app/);
  assert.match(grants, /REVOKE SELECT \\(%I\\) ON public\\.email_tokens FROM admint_app/);
  assert.match(grants, /GRANT SELECT \\(user_id, purpose, expires_at\\) ON email_tokens TO admint_app/);
  assert.doesNotMatch(grants, /GRANT SELECT, DELETE ON email_tokens TO admint_app/);
  assert.match(checks, /has_column_privilege\\('admint_app', 'email_tokens', 'token_hash', 'SELECT'\\)/);
});

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const required = ['app/page.tsx','app/layout.tsx','app/globals.css','app/advertise/page.tsx','app/admin/page.tsx','app/wallet/page.tsx','app/api/health/route.ts','components/wallet-connect.tsx','lib/wallet.ts','tests/project.test.mjs','db/migrations/001_init.sql','db/migrations/002_accounts.sql','db/migrations/003_moderation_indexes.sql','db/migrations/004_reports.sql','db/migrations/005_app_role_least_privilege.sql','db/migrations/006_review_revision.sql','db/migrations/007_column_level_update_grants.sql','db/migrations/008_harden_public_schema.sql','db/migrations/009_column_level_user_select.sql','db/migrations/010_column_level_insert_and_admin_guard.sql','db/migrations/011_secure_credential_mutations.sql','db/migrations/012_owner_only_admin_bootstrap.sql','db/migrations/013_user_row_locks.sql','db/migrations/014_email_links.sql','db/migrations/015_unique_email_tokens.sql','db/migrations/016_delete_drafts.sql','db/migrations/017_payment_records.sql','lib/mail.ts','lib/bot-check.ts','lib/email-links.ts','proxy.ts','lib/auth.ts','lib/db-config.mjs','tests/e2e/flow.mjs'];
const missing = required.filter(p => !existsSync(join(process.cwd(), p)));
if (pkg.name !== 'admint-rewards-marketplace') throw new Error('Unexpected package name');
if (!pkg.scripts?.build || !pkg.scripts?.test || !pkg.scripts?.typecheck) throw new Error('Required scripts missing');
if (missing.length) throw new Error(`Missing required project files: ${missing.join(', ')}`);
console.log(`AdMint structure verified (${required.length} required paths). Structure checks only; not a production security audit.`);

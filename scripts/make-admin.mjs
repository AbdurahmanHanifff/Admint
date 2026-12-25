import pg from 'pg';
import { connectionConfig } from '../lib/db-config.mjs';

const email = process.argv[2]?.trim().toLowerCase();
const connectionString = process.env.MIGRATION_DATABASE_URL;
if (!email || !connectionString) {
  throw new Error('Usage: MIGRATION_DATABASE_URL=<owner connection> npm run make-admin -- you@example.com');
}

const db = new pg.Client(connectionConfig(process.env, 'MIGRATION_DATABASE_URL'));
await db.connect();
try {
  await db.query('BEGIN');
  await db.query('SELECT pg_advisory_xact_lock(727002)');
  const activeAdmin = await db.query("SELECT 1 FROM users WHERE role='admin' AND closed_at IS NULL LIMIT 1");
  if (activeAdmin.rowCount) throw new Error('An active administrator already exists.');
  const promoted = await db.query(
    "UPDATE users SET role='admin' WHERE email=$1 AND closed_at IS NULL RETURNING id",
    [email],
  );
  if (!promoted.rowCount) throw new Error('No active account with that email. Sign up first.');
  await db.query("INSERT INTO audit_events (actor_id, action) VALUES ($1,'admin.claim')", [promoted.rows[0].id]);
  await db.query('COMMIT');
  console.log(`${email} is now the first administrator`);
} catch (error) {
  await db.query('ROLLBACK').catch(() => {});
  throw error;
} finally {
  await db.end();
}

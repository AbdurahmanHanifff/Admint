import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { connectionConfig } from '../lib/db-config.mjs';
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const db = new pg.Client(connectionConfig());
await db.connect();
await db.query('SELECT pg_advisory_lock(727001)');
await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)');
await db.query('ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY');
for (const name of readdirSync('db/migrations').sort()) {
  if ((await db.query('SELECT 1 FROM schema_migrations WHERE name=$1', [name])).rowCount) continue;
  await db.query('BEGIN');
  await db.query(readFileSync(`db/migrations/${name}`, 'utf8'));
  await db.query('INSERT INTO schema_migrations VALUES ($1)', [name]);
  await db.query('COMMIT');
  console.log(`applied ${name}`);
}
await db.end();

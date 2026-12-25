import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { connectionConfig } from '../lib/db-config.mjs';

const connectionString = process.env.MIGRATION_DATABASE_URL;
if (!connectionString) throw new Error('MIGRATION_DATABASE_URL is required; migrations must use the database-owner connection.');

const db = new pg.Client(connectionConfig(process.env, 'MIGRATION_DATABASE_URL'));
await db.connect();
let locked = false;
try {
  await db.query('SELECT pg_advisory_lock(727001)');
  locked = true;
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)');
  await db.query('ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY');

  for (const name of readdirSync('db/migrations').filter((file) => file.endsWith('.sql')).sort()) {
    if ((await db.query('SELECT 1 FROM schema_migrations WHERE name=$1', [name])).rowCount) continue;
    await db.query('BEGIN');
    try {
      await db.query(readFileSync(`db/migrations/${name}`, 'utf8'));
      await db.query('INSERT INTO schema_migrations VALUES ($1)', [name]);
      await db.query('COMMIT');
      console.log(`applied ${name}`);
    } catch (error) {
      await db.query('ROLLBACK').catch(() => {});
      throw error;
    }
  }
} finally {
  if (locked) await db.query('SELECT pg_advisory_unlock(727001)').catch(() => {});
  await db.end().catch(() => {});
}

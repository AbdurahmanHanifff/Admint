import { Pool, type PoolClient } from 'pg';
import { connectionConfig } from './db-config.mjs';

const globalForDb = globalThis as unknown as { admintPool?: Pool };

export function db(): Pool {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  if (!globalForDb.admintPool) {
    const pool = new Pool({
      ...connectionConfig(),
      max: 5,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
      // A stuck query must not hold one of the few connections forever.
      query_timeout: 15_000,
    });
    // A dropped idle connection must not crash the server.
    pool.on('error', (error: Error & { code?: string }) => console.error('database connection error', error.code ?? error.name ?? 'unknown'));
    globalForDb.admintPool = pool;
  }
  return globalForDb.admintPool;
}

export async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/** Makes one user's transactions take turns, without needing write access to the users table. */
export function lockUser(client: PoolClient, userId: string) {
  return client.query('SELECT pg_advisory_xact_lock(727003, hashtext($1))', [userId]);
}

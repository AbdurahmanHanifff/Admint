import { Pool, type PoolClient } from 'pg';
import { connectionConfig } from './db-config.mjs';

const globalForDb = globalThis as unknown as { admintPool?: Pool };

export function db(): Pool {
  if (!globalForDb.admintPool) {
    const pool = new Pool({
      ...connectionConfig(),
      max: 5,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
    });
    // A dropped idle connection must not crash the server.
    pool.on('error', (error) => console.error('database connection error', error.message));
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

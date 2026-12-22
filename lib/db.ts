import { Pool, type PoolClient } from 'pg';

const globalForDb = globalThis as unknown as { admintPool?: Pool };

export function db(): Pool {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  if (!globalForDb.admintPool) {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
      ssl: process.env.DATABASE_CA ? { ca: process.env.DATABASE_CA } : undefined,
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

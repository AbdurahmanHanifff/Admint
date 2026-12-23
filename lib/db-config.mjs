// Connection settings shared by the app and the database scripts.
import { readFileSync } from 'node:fs';

const LOCAL = new Set(['', 'localhost', '127.0.0.1', '[::1]']);

/**
 * Remote databases get verified TLS unless the URL says otherwise with sslmode.
 * @param {Record<string, string | undefined>} env
 * @returns {{ connectionString: string, ssl?: { ca?: string } }}
 */
export function connectionConfig(env = process.env, variable = 'DATABASE_URL') {
  const connectionString = env[variable];
  if (!connectionString) throw new Error(`${variable} is not set`);
  const ca = env.DATABASE_CA || (env.DATABASE_CA_FILE ? readFileSync(env.DATABASE_CA_FILE, 'utf8') : undefined);
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    // Forms such as "postgres://user@/db?host=/socket" that only pg itself reads.
    return ca ? { connectionString, ssl: { ca } } : { connectionString };
  }
  if (ca) {
    // pg lets sslmode in the URL replace the ssl option, which would drop the certificate.
    url.searchParams.delete('sslmode');
    return { connectionString: url.toString(), ssl: { ca } };
  }
  const local = LOCAL.has(url.hostname) || url.hostname.toLowerCase().startsWith('%2f') || Boolean(url.searchParams.get('host')?.startsWith('/'));
  const chosen = url.searchParams.has('sslmode') || url.searchParams.has('ssl') || Boolean(env.PGSSLMODE);
  return local || chosen ? { connectionString } : { connectionString, ssl: {} };
}

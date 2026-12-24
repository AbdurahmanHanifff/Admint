// Connection settings shared by the app and the database scripts.
import { readFileSync } from 'node:fs';

const LOCAL = new Set(['', 'localhost', '127.0.0.1', '[::1]']);
const FALSE_VALUES = new Set(['0', 'false', 'off', 'no']);
const INSECURE_SSL_MODES = new Set(['disable', 'allow', 'prefer', 'no-verify']);

/**
 * Remote databases use verified TLS by default. Explicit plaintext/fallback modes
 * are rejected for remote hosts; local development and Unix sockets may remain plaintext.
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
    // pg also accepts keyword strings and Unix socket URLs. They cannot be safely
    // classified as remote here, so production deployments should use a standard URL.
    return ca ? { connectionString, ssl: { ca } } : { connectionString };
  }

  const local = LOCAL.has(url.hostname) || url.hostname.toLowerCase().startsWith('%2f') || Boolean(url.searchParams.get('host')?.startsWith('/'));
  const urlSslMode = (url.searchParams.get('sslmode') || '').toLowerCase();
  const envSslMode = (env.PGSSLMODE || '').toLowerCase();
  const sslFlag = (url.searchParams.get('ssl') || '').toLowerCase();
  // A supplied CA is applied through the explicit `ssl` option below; URL SSL
  // parameters are removed because node-postgres otherwise lets them override it.
  if (!local && !ca && (INSECURE_SSL_MODES.has(urlSslMode) || INSECURE_SSL_MODES.has(envSslMode) || FALSE_VALUES.has(sslFlag))) {
    throw new Error('Remote PostgreSQL connections must use TLS; remove the insecure sslmode/ssl setting or use a verified TLS configuration.');
  }

  if (ca) {
    // pg lets URL SSL parameters replace the ssl option; keep the supplied CA authoritative.
    url.searchParams.delete('sslmode');
    url.searchParams.delete('ssl');
    return { connectionString: url.toString(), ssl: { ca } };
  }
  const chosen = url.searchParams.has('sslmode') || url.searchParams.has('ssl') || Boolean(env.PGSSLMODE);
  return local || chosen ? { connectionString } : { connectionString, ssl: {} };
}

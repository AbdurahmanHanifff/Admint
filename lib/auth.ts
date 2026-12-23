import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { cache } from 'react';
import type { PoolClient } from 'pg';
import { db } from './db';

export type Role = 'viewer' | 'advertiser' | 'admin';
export type User = { id: string; email: string; role: Role; verified: boolean };

const COOKIE = process.env.NODE_ENV === 'production' ? '__Host-admint_session' : 'admint_session';
const MAX_AGE = 60 * 60 * 24 * 7;
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password, salt, 64, (e, key) => (e ? reject(e) : resolve(key))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`;
}

export async function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':');
  // Fail closed on malformed/legacy database values instead of deriving with an attacker-controlled salt.
  if (!/^[0-9a-f]{32}$/i.test(salt ?? '') || !/^[0-9a-f]{128}$/i.test(hash ?? '')) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = await derive(password, Buffer.from(salt, 'hex'));
  return timingSafeEqual(actual, expected);
}

async function removeExpired() {
  try {
    await db().query('DELETE FROM sessions WHERE expires_at < now()');
    await db().query("DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'");
    await db().query('DELETE FROM email_tokens WHERE expires_at < now()');
    await db().query("DELETE FROM wallet_challenges WHERE expires_at < now() - interval '1 day'");
  } catch (error) {
    const detail = error as Error & { code?: string };
    console.error('cleanup failed', detail.code ?? detail.name ?? 'unknown');
  }
}

export async function createSessionToken(
  userId: string,
  passwordHash?: string,
  client: Pick<PoolClient, 'query'> = db(),
) {
  const token = randomBytes(32).toString('base64url');
  const created = await client.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     SELECT $1, $2::uuid, now() + make_interval(secs => $3)
     WHERE public.lock_active_user($2::uuid, $4::text)`,
    [sha256(token), userId, MAX_AGE, passwordHash ?? null],
  );
  return created.rowCount ? token : null;
}

export async function setSessionCookie(token: string) {
  after(removeExpired);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function startSession(userId: string, passwordHash?: string) {
  const token = await createSessionToken(userId, passwordHash);
  if (!token) return false;
  await setSessionCookie(token);
  return true;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  try {
    if (token) await db().query('DELETE FROM sessions WHERE token_hash=$1', [sha256(token)]);
  } finally {
    // Clear the browser cookie even when database revocation fails.
    jar.set(COOKIE, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 0,
    });
  }
}

// Cached per request: the header and the page both ask.
export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const result = await db().query<User>(
    'SELECT u.id, u.email, u.role, u.email_verified_at IS NOT NULL AS verified FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash=$1 AND s.expires_at > now() AND u.closed_at IS NULL',
    [sha256(token)],
  );
  return result.rows[0] ?? null;
});

/** Shown once. Only its hash is stored. Replaces email-based password reset. */
export async function issueRecoveryCode(userId: string, client: Pick<PoolClient, 'query'> = db()) {
  const code = randomBytes(15).toString('base64url');
  const updated = await client.query<{ changed: boolean }>(
    'SELECT public.set_user_recovery_hash($1, $2) AS changed',
    [userId, sha256(code)],
  );
  if (!updated.rows[0]?.changed) throw new Error('Unable to issue a recovery code for this account.');
  return code;
}
export const hashCode = sha256;

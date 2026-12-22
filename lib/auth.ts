import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { db } from './db';

export type Role = 'viewer' | 'advertiser' | 'admin';
export type User = { id: string; email: string; role: Role };

const COOKIE = 'admint_session';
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
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'hex')), Buffer.from(hash, 'hex'));
}

export async function startSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  await db().query('DELETE FROM sessions WHERE expires_at < now()');
  await db().query("INSERT INTO sessions VALUES ($1, $2, now() + make_interval(secs => $3))", [sha256(token), userId, MAX_AGE]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIES !== '1',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db().query('DELETE FROM sessions WHERE token_hash=$1', [sha256(token)]);
  jar.delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const result = await db().query<User>(
    'SELECT u.id, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash=$1 AND s.expires_at > now()',
    [sha256(token)],
  );
  return result.rows[0] ?? null;
}

/** Shown once. Only its hash is stored. Replaces email-based password reset. */
export async function issueRecoveryCode(userId: string) {
  const code = randomBytes(15).toString('base64url');
  await db().query('UPDATE users SET recovery_hash=$1 WHERE id=$2', [sha256(code), userId]);
  return code;
}
export const hashCode = sha256;

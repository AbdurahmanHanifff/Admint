import { createHash, randomBytes } from 'node:crypto';
import { db } from './db';
import { sendMail } from './mail';

export type Purpose = 'verify' | 'reset';
export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

const EMAILS: Record<Purpose, { minutes: number; subject: string; intro: string }> = {
  verify: { minutes: 24 * 60, subject: 'Confirm your AdMint email', intro: 'Open this link to confirm your email:' },
  reset: { minutes: 30, subject: 'Reset your AdMint password', intro: 'Open this link to choose a new password:' },
};

/** Sends a single-use link. Failures are logged, not thrown, so responses do not reveal who has an account. */
export async function sendLink(userId: string, email: string, purpose: Purpose) {
  const { minutes, subject, intro } = EMAILS[purpose];
  try {
    const token = randomBytes(32).toString('base64url');
    await db().query(
      'INSERT INTO email_tokens (token_hash, user_id, purpose, expires_at) VALUES ($1,$2,$3, now() + make_interval(mins => $4))',
      [tokenHash(token), userId, purpose, minutes],
    );
    // The token sits after "#", which browsers never send to a server, so it stays out of access logs.
    const link = `${new URL(process.env.APP_ORIGIN!).origin}/${purpose}#${token}`;
    await sendMail(email, subject, `${intro}\n\n${link}\n\nIt works once and expires in ${minutes >= 60 ? `${minutes / 60} hours` : `${minutes} minutes`}. If you did not ask for this, ignore this email.`);
  } catch (error) {
    console.error('email link failed', (error as Error & { code?: string }).code ?? (error as Error).message);
  }
}

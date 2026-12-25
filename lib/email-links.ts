import { createHash, randomBytes } from 'node:crypto';
import { transaction } from './db';
import { sendMail } from './mail';

export type Purpose = 'verify' | 'reset';
export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

const EMAILS: Record<Purpose, { minutes: number; subject: string; intro: string }> = {
  verify: { minutes: 24 * 60, subject: 'Confirm your AdMint email', intro: 'Open this link to confirm your email:' },
  reset: { minutes: 30, subject: 'Reset your AdMint password', intro: 'Open this link to choose a new password:' },
};

/** Issues one active link per account and purpose; previous links stop working immediately. */
export async function sendLink(userId: string, email: string, purpose: Purpose) {
  const { minutes, subject, intro } = EMAILS[purpose];
  try {
    const token = randomBytes(32).toString('base64url');
    await transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(727004, hashtext($1))', [`${userId}:${purpose}`]);
      await client.query('DELETE FROM email_tokens WHERE user_id=$1 AND purpose=$2', [userId, purpose]);
      await client.query(
        'INSERT INTO email_tokens (token_hash, user_id, purpose, expires_at) VALUES ($1,$2,$3, now() + make_interval(mins => $4))',
        [tokenHash(token), userId, purpose, minutes],
      );
    });
    const link = `${new URL(process.env.APP_ORIGIN!).origin}/${purpose}#${token}`;
    await sendMail(email, subject, `${intro}\n\n${link}\n\nIt works once and expires in ${minutes >= 60 ? `${minutes / 60} hours` : `${minutes} minutes`}. If you did not ask for this, ignore this email.`);
    return true;
  } catch (error) {
    const detail = error as Error & { code?: string };
    console.error('email link failed', detail.code ?? detail.name ?? 'unknown');
    return false;
  }
}

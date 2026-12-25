import { after } from 'next/server';
import { ApiError, clientIp, newPassword, post, rateLimit, text } from '../../../../lib/api';
import { createSessionToken, hashPassword, issueRecoveryCode, setSessionCookie } from '../../../../lib/auth';
import { transaction } from '../../../../lib/db';
import { requireHuman } from '../../../../lib/bot-check';
import { sendLink } from '../../../../lib/email-links';
import { mailEnabled } from '../../../../lib/mail';

export const POST = post(async (body, request) => {
  const email = text(body, 'email', 200, 3).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new ApiError(400, 'Enter a valid email.');
  const password = newPassword(body);
  const role = body.role === 'advertiser' ? 'advertiser' : 'viewer';
  // Per address first, so one source cannot use up the shared allowance.
  const ip = clientIp(request);
  if (ip !== 'local') await rateLimit(`signup:${ip}`, 5, 3600);
  await requireHuman(body, ip, new URL(process.env.APP_ORIGIN || request.url).hostname);
  // Counted after the check, so bots cannot use up the shared allowance.
  await rateLimit('signup', 200, 3600);
  const passwordHash = await hashPassword(password);

  // The user, initial recovery code and first session are created or rolled back together.
  const created = await transaction(async (client) => {
    const result = await client.query(
      'INSERT INTO users (email, password_hash, role) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING RETURNING id',
      [email, passwordHash, role],
    );
    if (!result.rowCount) throw new ApiError(409, 'That email is already registered.');
    const userId = result.rows[0].id as string;
    const recoveryCode = await issueRecoveryCode(userId, client);
    const sessionToken = await createSessionToken(userId, passwordHash, client);
    if (!sessionToken) throw new ApiError(500, 'Account setup could not be completed.');
    return { userId, recoveryCode, sessionToken };
  });
  await setSessionCookie(created.sessionToken);
  if (mailEnabled()) after(() => sendLink(created.userId, email, 'verify'));
  return { role, recoveryCode: created.recoveryCode };
});

import { ApiError, clientIp, newPassword, post, rateLimit, text } from '../../../../lib/api';
import { hashPassword, issueRecoveryCode, startSession } from '../../../../lib/auth';
import { db } from '../../../../lib/db';

export const POST = post(async (body, request) => {
  const email = text(body, 'email', 200, 3).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new ApiError(400, 'Enter a valid email.');
  const password = newPassword(body);
  const role = body.role === 'advertiser' ? 'advertiser' : 'viewer';
  // Per address first, so one source cannot use up the shared allowance.
  const ip = clientIp(request);
  if (ip !== 'local') await rateLimit(`signup:${ip}`, 5, 3600);
  await rateLimit('signup', 200, 3600);
  const result = await db().query(
    'INSERT INTO users (email, password_hash, role) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING RETURNING id',
    [email, await hashPassword(password), role],
  );
  if (!result.rowCount) throw new ApiError(409, 'That email is already registered.');
  await startSession(result.rows[0].id);
  return { role, recoveryCode: await issueRecoveryCode(result.rows[0].id) };
});

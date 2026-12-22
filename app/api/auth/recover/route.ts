import { ApiError, clientIp, newPassword, post, rateLimit, text } from '../../../../lib/api';
import { hashCode, hashPassword, issueRecoveryCode, startSession } from '../../../../lib/auth';
import { db } from '../../../../lib/db';

export const POST = post(async (body, request) => {
  const email = text(body, 'email', 200, 3).toLowerCase();
  const ip = clientIp(request);
  await rateLimit(`recover:${ip}:${email}`, 5, 3600);
  await rateLimit(`recover-email:${email}`, 30, 3600);
  if (ip !== 'local') await rateLimit(`recover-ip:${ip}`, 20, 3600);
  const code = text(body, 'code', 40);
  const hash = await hashPassword(newPassword(body));
  // Clearing the code in the same statement makes it single-use.
  const user = (await db().query(
    'UPDATE users SET password_hash=$1, recovery_hash=NULL WHERE email=$2 AND recovery_hash=$3 AND closed_at IS NULL RETURNING id',
    [hash, email, hashCode(code)],
  )).rows[0];
  if (!user) throw new ApiError(401, 'That email and recovery code do not match.');
  await db().query('DELETE FROM sessions WHERE user_id=$1', [user.id]);
  await startSession(user.id);
  return { recoveryCode: await issueRecoveryCode(user.id) };
});

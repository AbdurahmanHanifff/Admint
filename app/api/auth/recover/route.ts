import { ApiError, clientIp, newPassword, post, rateLimit, text } from '../../../../lib/api';
import { hashCode, hashPassword, issueRecoveryCode, startSession } from '../../../../lib/auth';
import { transaction } from '../../../../lib/db';

export const POST = post(async (body, request) => {
  const email = text(body, 'email', 200, 3).toLowerCase();
  const ip = clientIp(request);
  if (ip !== 'local') await rateLimit(`recover-ip:${ip}`, 20, 3600);
  await rateLimit(`recover:${ip}:${email}`, 5, 3600);
  await rateLimit(`recover-email:${email}`, 30, 3600);
  const code = text(body, 'code', 40);
  const hash = await hashPassword(newPassword(body));
  // One transaction: the reset, the sign-outs and the new code all happen, or none do.
  const { userId, recoveryCode } = await transaction(async (client) => {
    const user = (await client.query(
      'UPDATE users SET password_hash=$1, recovery_hash=NULL WHERE email=$2 AND recovery_hash=$3 AND closed_at IS NULL RETURNING id',
      [hash, email, hashCode(code)],
    )).rows[0];
    if (!user) throw new ApiError(401, 'That email and recovery code do not match.');
    await client.query('DELETE FROM sessions WHERE user_id=$1', [user.id]);
    return { userId: user.id as string, recoveryCode: await issueRecoveryCode(user.id, client) };
  });
  if (!(await startSession(userId, hash))) throw new ApiError(401, 'Recovery was superseded. Use the latest recovery code.');
  return { recoveryCode };
});

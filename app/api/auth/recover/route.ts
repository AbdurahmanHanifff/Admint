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
    const result = await client.query<{ user_id: string | null }>(
      'SELECT public.consume_user_recovery_code($1, $2, $3) AS user_id',
      [email, hashCode(code), hash],
    );
    const userId = result.rows[0]?.user_id;
    if (!userId) throw new ApiError(401, 'That email and recovery code do not match.');
    await client.query('DELETE FROM sessions WHERE user_id=$1', [userId]);
    return { userId, recoveryCode: await issueRecoveryCode(userId, client) };
  });
  if (!(await startSession(userId, hash))) throw new ApiError(401, 'Recovery was superseded. Use the latest recovery code.');
  return { recoveryCode };
});

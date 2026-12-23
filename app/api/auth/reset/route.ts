import { ApiError, clientIp, newPassword, post, rateLimit, text } from '../../../../lib/api';
import { hashPassword, issueRecoveryCode, startSession } from '../../../../lib/auth';
import { transaction } from '../../../../lib/db';
import { tokenHash } from '../../../../lib/email-links';

export const POST = post(async (body, request) => {
  const ip = clientIp(request);
  if (ip !== 'local') await rateLimit(`reset-use-ip:${ip}`, 20, 3600);
  const token = text(body, 'token', 100);
  const hash = await hashPassword(newPassword(body));
  const { userId, recoveryCode } = await transaction(async (client) => {
    const result = await client.query<{ user_id: string | null }>('SELECT public.reset_password_with_token($1, $2) AS user_id', [tokenHash(token), hash]);
    const userId = result.rows[0]?.user_id;
    if (!userId) throw new ApiError(400, 'That link has expired or was already used.');
    await client.query('DELETE FROM sessions WHERE user_id=$1', [userId]);
    return { userId, recoveryCode: await issueRecoveryCode(userId, client) };
  });
  if (!(await startSession(userId, hash))) throw new ApiError(401, 'Sign in with your newest password.');
  return { recoveryCode };
});

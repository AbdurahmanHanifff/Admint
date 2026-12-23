import { ApiError, newPassword, post, rateLimit, requireUser, text } from '../../../lib/api';
import { checkPassword, endSession, hashPassword, issueRecoveryCode, startSession } from '../../../lib/auth';
import { db, transaction } from '../../../lib/db';

export const POST = post(async (body) => {
  const user = await requireUser('viewer', 'advertiser', 'admin');
  await rateLimit(`account:${user.id}`, 10, 900);
  const action = text(body, 'action', 20);
  const current = typeof body.current === 'string' && body.current.length <= 200 ? body.current : '';
  const stored = (await db().query('SELECT password_hash FROM users WHERE id=$1', [user.id])).rows[0].password_hash;
  if (!(await checkPassword(current, stored))) throw new ApiError(401, 'Current password is wrong.');

  if (action === 'password') {
    const hash = await hashPassword(newPassword(body));
    // The old recovery code is replaced too, so someone who copied it cannot take the account back.
    const recoveryCode = await transaction(async (client) => {
      // Fails if a recovery or another change landed after the current password was checked.
      const changed = await client.query<{ changed: boolean }>(
        'SELECT public.set_user_password_if_current($1, $2, $3) AS changed',
        [user.id, stored, hash],
      );
      if (!changed.rows[0]?.changed) throw new ApiError(401, 'Current password is wrong.');
      await client.query('DELETE FROM sessions WHERE user_id=$1', [user.id]);
      return issueRecoveryCode(user.id, client);
    });
    if (!(await startSession(user.id, hash))) throw new ApiError(401, 'Password changed again. Sign in with the latest password.');
    return { message: 'Password changed. Other devices were signed out.', recoveryCode };
  }
  if (action === 'recovery') return { recoveryCode: await issueRecoveryCode(user.id) };
  if (action === 'close') {
    // A security-definer database function performs the full closure and last-admin check atomically.
    const result = await transaction(async (client) => client.query<{ closed: boolean }>(
      'SELECT public.close_user_account($1) AS closed',
      [user.id],
    ));
    if (!result.rows[0]?.closed) throw new ApiError(409, 'The account could not be closed. The last active administrator cannot close this account.');
    await endSession();
    return { closed: true };
  }
  throw new ApiError(400, 'Unknown action.');
});

import { timingSafeEqual } from 'node:crypto';
import { ApiError, newPassword, post, rateLimit, requireUser, text } from '../../../lib/api';
import { checkPassword, endSession, hashCode, hashPassword, issueRecoveryCode, startSession } from '../../../lib/auth';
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
  if (action === 'admin') {
    // First-admin setup only: needs the server's secret, and stops working once an admin exists.
    const secret = process.env.ADMIN_SETUP_CODE ?? '';
    const given = text(body, 'code', 100);
    if (secret.length < 20 || !timingSafeEqual(Buffer.from(hashCode(given)), Buffer.from(hashCode(secret)))) throw new ApiError(403, 'That code is not valid.');
    await transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(727002)');
      if ((await client.query("SELECT 1 FROM users WHERE role='admin' AND closed_at IS NULL")).rowCount) throw new ApiError(409, 'An admin already exists.');
      const promoted = await client.query(
        "UPDATE users SET role='admin' WHERE id=$1 AND closed_at IS NULL RETURNING id",
        [user.id],
      );
      if (!promoted.rowCount) throw new ApiError(409, 'This account is no longer eligible for administrator setup.');
      await client.query("INSERT INTO audit_events (actor_id, action) VALUES ($1,'admin.claim')", [user.id]);
    });
    return { message: 'This account is now the admin.' };
  }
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

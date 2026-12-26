import { ApiError, integer, post, rateLimit, requireUser, requireVerified, text } from '../../../lib/api';
import { lockUser, transaction } from '../../../lib/db';

/** Notes that an advertiser says they paid. It moves no money and credits nothing until an admin checks it. */
export const POST = post(async (body) => {
  const user = await requireUser('advertiser');
  requireVerified(user);
  await rateLimit(`payment:${user.id}`, 10, 3600);
  const amount = integer(body, 'amount', 1, 100_000_000);
  const reference = text(body, 'reference', 80);
  return transaction(async (client) => {
    await lockUser(client, user.id);
    const pending = await client.query("SELECT count(*)::int AS n FROM sponsor_payments WHERE owner_id=$1 AND status='pending'", [user.id]);
    if (pending.rows[0].n >= 5) throw new ApiError(409, 'You already have 5 payments waiting to be checked.');
    const result = await client.query(
      'INSERT INTO sponsor_payments (owner_id, amount_gyd, reference) VALUES ($1,$2,$3) RETURNING id',
      [user.id, amount, reference],
    );
    return { id: result.rows[0].id as string };
  });
});

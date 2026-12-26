import { ApiError, post, rateLimit, requireUser, text, uuid } from '../../../../lib/api';
import { transaction } from '../../../../lib/db';

// action -> [current status, new status]
const ACTIONS: Record<string, [string, string]> = {
  received: ['pending', 'received'],
  reject: ['pending', 'rejected'],
  refund: ['received', 'refunded'],
};

export const POST = post(async (body) => {
  const action = text(body, 'action', 10);
  if (!Object.hasOwn(ACTIONS, action)) throw new ApiError(400, 'Unknown action.');
  const [from, to] = ACTIONS[action];
  const user = await requireUser('admin');
  await rateLimit(`admin-payment:${user.id}`, 120, 3600);
  const id = uuid(body, 'id');
  const note = action === 'received' ? null : text(body, 'reason', 200);
  return transaction(async (client) => {
    try {
      const result = await client.query(
        'UPDATE sponsor_payments SET status=$1, note=$2, decided_at=now(), decided_by=$3 WHERE id=$4 AND status=$5 RETURNING id',
        [to, note, user.id, id, from],
      );
      if (!result.rowCount) throw new ApiError(409, 'That payment has already changed. Refresh and try again.');
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new ApiError(409, 'That bank reference has already been counted.');
      throw error;
    }
    await client.query('INSERT INTO audit_events (actor_id, action, target_id) VALUES ($1,$2,$3)', [user.id, `payment.${action}`, id]);
    return { status: to };
  });
});

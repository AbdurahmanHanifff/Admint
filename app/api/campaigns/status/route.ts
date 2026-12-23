import { ApiError, post, requireUser, text, uuid } from '../../../../lib/api';
import { transaction } from '../../../../lib/db';

// action -> [required role, allowed current statuses, new status]
const ACTIONS: Record<string, ['advertiser' | 'admin', string[], string]> = {
  submit: ['advertiser', ['draft'], 'review'],
  pause: ['advertiser', ['approved'], 'paused'],
  resume: ['advertiser', ['paused'], 'approved'],
  revise: ['advertiser', ['rejected'], 'draft'],
  approve: ['admin', ['review'], 'approved'],
  reject: ['admin', ['review'], 'rejected'],
  takedown: ['admin', ['approved', 'paused'], 'rejected'],
};

export const POST = post(async (body) => {
  const action = text(body, 'action', 10);
  if (!Object.hasOwn(ACTIONS, action)) throw new ApiError(400, 'Unknown action.');
  const [role, from, to] = ACTIONS[action];
  const user = await requireUser(role);
  const id = uuid(body, 'id');
  const note = to === 'rejected' ? text(body, 'reason', 200) : null;
  return transaction(async (client) => {
    // Resume only works on a campaign an admin has already approved.
    const result = await client.query(
      `UPDATE campaigns SET status=$1, approved_at = CASE WHEN $6 THEN now() ELSE approved_at END,
              review_note = CASE WHEN $7::text IS NOT NULL THEN $7 WHEN $8 THEN NULL ELSE review_note END
       WHERE id=$2 AND status = ANY($3) AND ($4 OR owner_id=$5) RETURNING id`,
      [to, id, from, role === 'admin', user.id, action === 'approve', note, action === 'submit'],
    );
    if (!result.rowCount) throw new ApiError(409, 'That campaign cannot be changed that way.');
    await client.query('INSERT INTO audit_events (actor_id, action, target_id) VALUES ($1,$2,$3)', [user.id, `campaign.${action}`, id]);
    return { status: to };
  });
});

import { ApiError, integer, post, rateLimit, requireUser, requireVerified, text, uuid } from '../../../../lib/api';
import { lockUser, transaction } from '../../../../lib/db';
import { PENDING_REVIEW_CAP } from '../../../../lib/rules';

// action -> [required role, allowed current statuses, new status]
const ACTIONS: Record<string, ['advertiser' | 'admin', string[], string]> = {
  submit: ['advertiser', ['draft'], 'review'],
  withdraw: ['advertiser', ['review'], 'draft'],
  delete: ['advertiser', ['draft', 'rejected'], 'deleted'],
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
  if (action === 'submit') requireVerified(user);
  // Bound both advertiser status churn and privileged moderation/audit volume.
  if (role === 'advertiser') await rateLimit(`status:${user.id}`, 60, 3600);
  else await rateLimit(`admin-status:${user.id}`, 120, 3600);
  const id = uuid(body, 'id');
  const note = to === 'rejected' ? text(body, 'reason', 200) : null;
  // A review decision names the submission the admin actually read.
  const revision = action === 'approve' || action === 'reject' ? integer(body, 'revision', 0, 1_000_000_000) : null;
  return transaction(async (client) => {
    if (action === 'submit') {
      await lockUser(client, user.id);
      const pending = await client.query("SELECT count(*)::int AS n FROM campaigns WHERE owner_id=$1 AND status='review'", [user.id]);
      if (pending.rows[0].n >= PENDING_REVIEW_CAP) throw new ApiError(409, `You already have ${PENDING_REVIEW_CAP} campaigns waiting for review.`);
    }
    // Resume only works on a campaign an admin has already approved.
    const result = await client.query(
      `UPDATE campaigns SET status=$1, approved_at = CASE WHEN $6 THEN now() ELSE approved_at END,
              review_note = CASE WHEN $7::text IS NOT NULL THEN $7 WHEN $8 THEN NULL ELSE review_note END,
              revision = revision + CASE WHEN $8 THEN 1 ELSE 0 END,
              submitted_at = CASE WHEN $8 THEN now() ELSE submitted_at END
       WHERE id=$2 AND status = ANY($3) AND ($4 OR owner_id=$5) AND ($9::int IS NULL OR revision=$9) RETURNING id`,
      [to, id, from, role === 'admin', user.id, action === 'approve', note, action === 'submit', revision],
    );
    if (!result.rowCount) throw new ApiError(409, 'That campaign cannot be changed that way. Refresh and try again.');
    await client.query('INSERT INTO audit_events (actor_id, action, target_id) VALUES ($1,$2,$3)', [user.id, `campaign.${action}`, id]);
    return { status: to };
  });
});

import { ApiError, clientIp, post, rateLimit, requireUser, requireVerified, uuid } from '../../../../lib/api';
import { lockUser, transaction } from '../../../../lib/db';
import { DAILY_VIEW_CAP, EARN_PER_ADDRESS } from '../../../../lib/rules';

export const POST = post(async (body, request) => {
  const user = await requireUser('viewer');
  requireVerified(user);
  const viewId = uuid(body, 'viewId');
  const ip = clientIp(request);
  return transaction(async (client) => {
    // One claim at a time per user, so parallel completions cannot slip past the daily cap.
    await lockUser(client, user.id);
    const view = (await client.query(
      `SELECT v.campaign_id, v.completed_at, v.view_day = (now() AT TIME ZONE 'utc')::date AS today,
              -- Time counts from the start or the previous reward, whichever is later, so ads cannot be watched in parallel.
              extract(epoch FROM now() - greatest(v.started_at,
                (SELECT max(p.completed_at) FROM ad_views p WHERE p.user_id = v.user_id))) >= c.duration_seconds AS long_enough
       FROM ad_views v JOIN campaigns c ON c.id = v.campaign_id
       WHERE v.id=$1 AND v.user_id=$2 FOR UPDATE OF v`,
      [viewId, user.id],
    )).rows[0];
    if (!view) throw new ApiError(404, 'View not found.');
    if (view.completed_at) throw new ApiError(409, 'This view was already counted.');
    if (!view.today) throw new ApiError(409, 'This view has expired. Start again.');
    if (!view.long_enough) throw new ApiError(409, 'The ad has not finished yet.');
    const done = await client.query(
      "SELECT count(*)::int AS n FROM ad_views WHERE user_id=$1 AND view_day=(now() AT TIME ZONE 'utc')::date AND completed_at IS NOT NULL",
      [user.id],
    );
    if (done.rows[0].n >= DAILY_VIEW_CAP) throw new ApiError(429, 'Daily view limit reached.');
    // The row update both checks availability and consumes one view, so a budget cannot be overspent.
    const budget = await client.query(
      "UPDATE campaigns SET views_used = views_used + 1 WHERE id=$1 AND status='approved' AND views_used < view_limit RETURNING reward_points",
      [view.campaign_id],
    );
    if (!budget.rowCount) throw new ApiError(409, 'That campaign has ended or been paused.');
    // Slows reward farming with many accounts from one address. Only rewards count, and the ceiling
    // leaves room for people who share an address. Not full fraud protection.
    if (ip !== 'local') await rateLimit(`earn-ip:${ip}`, EARN_PER_ADDRESS, 86400, client);
    const points = budget.rows[0].reward_points as number;
    await client.query('UPDATE ad_views SET completed_at=now() WHERE id=$1', [viewId]);
    await client.query('INSERT INTO point_ledger (user_id, view_id, points) VALUES ($1,$2,$3)', [user.id, viewId, points]);
    return { points };
  });
});

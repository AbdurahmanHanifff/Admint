import { ApiError, clientIp, post, rateLimit, rateLimitKey, requireUser, requireVerified, uuid } from '../../../../lib/api';
import { db } from '../../../../lib/db';
import { DAILY_VIEW_CAP, EARN_PER_ADDRESS } from '../../../../lib/rules';

export const POST = post(async (body, request) => {
  const user = await requireUser('viewer');
  requireVerified(user);
  await rateLimit(`view:${user.id}`, 120, 3600);
  const campaignId = uuid(body, 'campaignId');
  const campaign = (await db().query(
    "SELECT name, message, link, duration_seconds FROM campaigns WHERE id=$1 AND status='approved' AND views_used < view_limit",
    [campaignId],
  )).rows[0];
  if (!campaign) throw new ApiError(409, 'That campaign is not available.');
  // Say so before the viewer sits through an ad that cannot be rewarded.
  const ip = clientIp(request);
  if (ip !== 'local') {
    const used = await db().query("SELECT 1 FROM rate_limits WHERE key=$1 AND hits >= $2 AND window_start > now() - interval '1 day'", [rateLimitKey(`earn-ip:${ip}`), EARN_PER_ADDRESS]);
    if (used.rowCount) throw new ApiError(429, 'This network has reached its daily reward limit.');
  }
  const today = "(now() AT TIME ZONE 'utc')::date";
  const done = await db().query(`SELECT count(*)::int AS n FROM ad_views WHERE user_id=$1 AND view_day=${today} AND completed_at IS NOT NULL`, [user.id]);
  if (done.rows[0].n >= DAILY_VIEW_CAP) throw new ApiError(429, 'Daily view limit reached.');
  // Restarting an unfinished view resets its timer.
  const view = await db().query(
    `INSERT INTO ad_views AS v (user_id, campaign_id) VALUES ($1,$2)
     ON CONFLICT (user_id, campaign_id, view_day) DO UPDATE SET started_at=now() WHERE v.completed_at IS NULL
     RETURNING id`,
    [user.id, campaignId],
  );
  if (!view.rowCount) throw new ApiError(409, 'You already earned from this campaign today.');
  return {
    viewId: view.rows[0].id as string,
    campaignId,
    name: campaign.name as string,
    message: campaign.message as string,
    link: campaign.link as string | null,
    durationSeconds: campaign.duration_seconds as number,
  };
});

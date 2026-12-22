import { ApiError, integer, post, rateLimit, requireUser, text } from '../../../lib/api';
import { db } from '../../../lib/db';

export const POST = post(async (body) => {
  const user = await requireUser('advertiser');
  await rateLimit(`campaign:${user.id}`, 30, 3600);
  const link = typeof body.link === 'string' && body.link.trim() ? text(body, 'link', 300) : null;
  if (link && !(link.startsWith('https://') && URL.canParse(link))) throw new ApiError(400, 'Link must start with https://');
  const result = await db().query(
    `INSERT INTO campaigns (owner_id, name, message, link, duration_seconds, reward_points, view_limit)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [user.id, text(body, 'name', 80), text(body, 'message', 500), link,
      integer(body, 'durationSeconds', 5, 120), integer(body, 'rewardPoints', 1, 100), integer(body, 'viewLimit', 1, 100000)],
  );
  return { id: result.rows[0].id as string };
});

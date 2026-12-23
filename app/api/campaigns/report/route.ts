import { ApiError, post, rateLimit, requireUser, text, uuid } from '../../../../lib/api';
import { db } from '../../../../lib/db';

export const POST = post(async (body) => {
  const user = await requireUser('viewer');
  await rateLimit(`report:${user.id}`, 10, 3600);
  const id = uuid(body, 'id');
  // Only someone who has actually opened the ad can report it, once.
  const result = await db().query(
    `INSERT INTO campaign_reports (campaign_id, user_id, reason)
     SELECT $1, $2, $3 WHERE EXISTS (SELECT 1 FROM ad_views WHERE campaign_id=$1 AND user_id=$2)
     ON CONFLICT (campaign_id, user_id) DO UPDATE SET reason=$3 RETURNING campaign_id`,
    [id, user.id, text(body, 'reason', 200)],
  );
  if (!result.rowCount) throw new ApiError(409, 'Open the ad before reporting it.');
  return { ok: true };
});

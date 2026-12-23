import { ApiError, integer, post, rateLimit, requireUser, text, uuid } from '../../../lib/api';
import { db } from '../../../lib/db';

export const POST = post(async (body) => {
  const user = await requireUser('advertiser');
  await rateLimit(`campaign:${user.id}`, 30, 3600);
  const link = typeof body.link === 'string' && body.link.trim() ? text(body, 'link', 300) : null;
  if (link && !(link.startsWith('https://') && URL.canParse(link))) throw new ApiError(400, 'Link must start with https://');
  // "https://trusted.example@other.example" looks like one site and opens another.
  if (link && (new URL(link).username || new URL(link).password)) throw new ApiError(400, 'Link cannot contain a username or password.');
  const values = [text(body, 'name', 80), text(body, 'message', 500), link,
    integer(body, 'durationSeconds', 5, 120), integer(body, 'rewardPoints', 1, 100), integer(body, 'viewLimit', 1, 100000)];
  if (body.id) {
    // Only drafts can change, so nothing differs from what an admin approved.
    const updated = await db().query(
      `UPDATE campaigns SET name=$1, message=$2, link=$3, duration_seconds=$4, reward_points=$5, view_limit=$6
       WHERE id=$7 AND owner_id=$8 AND status='draft' AND views_used <= $6 RETURNING id`,
      [...values, uuid(body, 'id'), user.id],
    );
    if (!updated.rowCount) throw new ApiError(409, 'Only your drafts can be edited, and the view limit cannot drop below views already used.');
    return { id: updated.rows[0].id as string };
  }
  const result = await db().query(
    `INSERT INTO campaigns (name, message, link, duration_seconds, reward_points, view_limit, owner_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [...values, user.id],
  );
  return { id: result.rows[0].id as string };
});

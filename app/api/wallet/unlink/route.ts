import { post, requireUser, text } from '../../../../lib/api';
import { db } from '../../../../lib/db';

export const POST = post(async (body) => {
  const user = await requireUser('viewer', 'advertiser', 'admin');
  await db().query('DELETE FROM wallets WHERE user_id=$1 AND address=$2', [user.id, text(body, 'address', 42, 42).toLowerCase()]);
  return { ok: true };
});

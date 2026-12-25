import { ApiError, post, rateLimit, requireUser, text } from '../../../../lib/api';
import { transaction } from '../../../../lib/db';
import { isEvmAddress } from '../../../../lib/wallet';

export const POST = post(async (body) => {
  const user = await requireUser('viewer', 'advertiser', 'admin');
  await rateLimit(`wallet-unlink:${user.id}`, 20, 3600);
  const address = text(body, 'address', 42, 42).toLowerCase();
  if (!isEvmAddress(address)) throw new ApiError(400, 'Invalid wallet address.');
  await transaction(async (client) => {
    const deleted = await client.query(
      'DELETE FROM wallets WHERE user_id=$1 AND address=$2 RETURNING address',
      [user.id, address],
    );
    if (deleted.rowCount) {
      await client.query("INSERT INTO audit_events (actor_id, action) VALUES ($1,'wallet.unlink')", [user.id]);
    }
  });
  return { ok: true };
});

import { verifyMessage } from 'viem';
import { ApiError, clientIp, post, rateLimit, requireUser, text, uuid } from '../../../../lib/api';
import { db, transaction } from '../../../../lib/db';

export const POST = post(async (body, request) => {
  const user = await requireUser('viewer', 'advertiser', 'admin');
  await rateLimit(`wallet-verify:${user.id}`, 20, 3600);
  const ip = clientIp(request);
  if (ip !== 'local') await rateLimit(`wallet-verify-ip:${ip}`, 60, 3600);
  const id = uuid(body, 'challengeId');
  const signature = text(body, 'signature', 200) as `0x${string}`;
  // Consume first: each challenge gets exactly one attempt.
  const challenge = (await db().query(
    `UPDATE wallet_challenges SET consumed_at=now()
     WHERE id=$1 AND user_id=$2 AND consumed_at IS NULL AND expires_at > now()
     RETURNING address, chain_id, message`,
    [id, user.id],
  )).rows[0];
  if (!challenge) throw new ApiError(409, 'This request expired or was already used. Try again.');
  const valid = await verifyMessage({ address: challenge.address, message: challenge.message, signature }).catch(() => false);
  if (!valid) throw new ApiError(400, 'Signature does not match that wallet.');
  return transaction(async (client) => {
    const saved = await client.query(
      `INSERT INTO wallets AS w (user_id, address, chain_id) VALUES ($1,$2,$3)
       ON CONFLICT (address) DO UPDATE SET chain_id=$3, verified_at=now() WHERE w.user_id=$1
       RETURNING address`,
      [user.id, challenge.address, challenge.chain_id],
    );
    if (!saved.rowCount) throw new ApiError(409, 'That wallet is linked to another account.');
    await client.query("INSERT INTO audit_events (actor_id, action) VALUES ($1,'wallet.verify')", [user.id]);
    return { address: challenge.address as string };
  });
});

import { randomBytes } from 'node:crypto';
import { ApiError, clientIp, post, rateLimit, requireUser, text } from '../../../../lib/api';
import { db } from '../../../../lib/db';
import { EVM_NETWORKS, isEvmAddress } from '../../../../lib/wallet';

export const POST = post(async (body, request) => {
  const user = await requireUser('viewer', 'advertiser', 'admin');
  await rateLimit(`wallet:${user.id}`, 20, 3600);
  const ip = clientIp(request);
  // Bound challenge-row creation across account farms sharing one trusted network.
  if (ip !== 'local') await rateLimit(`wallet-challenge-ip:${ip}`, 60, 3600);
  const address = text(body, 'address', 42, 42);
  if (!isEvmAddress(address)) throw new ApiError(400, 'Invalid address.');
  const chainHex = text(body, 'chainId', 12);
  if (!Object.hasOwn(EVM_NETWORKS, chainHex)) throw new ApiError(400, 'Switch to Ethereum, Polygon, Arbitrum One or Base.');
  const domain = process.env.APP_ORIGIN ? new URL(process.env.APP_ORIGIN).host : request.headers.get('host');
  const now = new Date();
  const expires = new Date(now.getTime() + 5 * 60_000);
  const message = [
    `${domain} asks you to prove you control this wallet.`,
    'This is not a transaction and costs nothing.',
    '',
    'Purpose: Link this wallet to your signed-in AdMint account.',
    `Address: ${address.toLowerCase()}`,
    `Chain ID: ${Number(chainHex)}`,
    `Nonce: ${randomBytes(16).toString('hex')}`,
    `Issued: ${now.toISOString()}`,
    `Expires: ${expires.toISOString()}`,
  ].join('\n');
  const result = await db().query(
    'INSERT INTO wallet_challenges (user_id, address, chain_id, message, expires_at) VALUES ($1,$2,$3,$4,$5) RETURNING id',
    [user.id, address.toLowerCase(), Number(chainHex), message, expires],
  );
  return { challengeId: result.rows[0].id as string, message };
});

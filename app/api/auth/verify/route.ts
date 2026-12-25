import { ApiError, clientIp, post, rateLimit, text } from '../../../../lib/api';
import { db } from '../../../../lib/db';
import { tokenHash } from '../../../../lib/email-links';

export const POST = post(async (body, request) => {
  const ip = clientIp(request);
  if (ip !== 'local') await rateLimit(`verify-ip:${ip}`, 30, 3600);
  const result = await db().query<{ ok: boolean }>('SELECT public.confirm_email($1) AS ok', [tokenHash(text(body, 'token', 100))]);
  if (!result.rows[0].ok) throw new ApiError(400, 'That link has expired or was already used.');
  return { ok: true };
});

import { after } from 'next/server';
import { ApiError, clientIp, post, rateLimit, text } from '../../../../lib/api';
import { requireHuman } from '../../../../lib/bot-check';
import { db } from '../../../../lib/db';
import { sendLink } from '../../../../lib/email-links';
import { mailEnabled } from '../../../../lib/mail';

export const POST = post(async (body, request) => {
  if (!mailEnabled()) throw new ApiError(404, 'Email is not switched on.');
  const email = text(body, 'email', 200, 3).toLowerCase();
  const ip = clientIp(request);
  if (ip !== 'local') await rateLimit(`reset-ip:${ip}`, 10, 3600);
  await requireHuman(body, ip, new URL(process.env.APP_ORIGIN || request.url).hostname);
  await rateLimit(`reset:${email}`, 3, 3600);
  await rateLimit('reset', 100, 3600);
  // Looked up and sent after the reply, so timing and wording are the same whether or not the account exists.
  after(async () => {
    const user = (await db().query('SELECT id FROM users WHERE email=$1 AND closed_at IS NULL', [email])).rows[0];
    if (user) await sendLink(user.id, email, 'reset');
  });
  return { message: 'If that address has an account, a reset link is on its way.' };
});

import { ApiError, clientIp, post, rateLimit, text } from '../../../../lib/api';
import { checkPassword, hashPassword, startSession } from '../../../../lib/auth';
import { db } from '../../../../lib/db';

const dummy = hashPassword('timing-equaliser-password');

export const POST = post(async (body, request) => {
  const ip = clientIp(request);
  if (ip !== 'local') await rateLimit(`login-ip:${ip}`, 30, 900);
  const email = text(body, 'email', 200, 3).toLowerCase();
  // Tight per address-and-email, looser per email, so a stranger cannot easily lock someone out.
  await rateLimit(`login:${ip}:${email}`, 10, 900);
  await rateLimit(`login-email:${email}`, 50, 900);
  const password = typeof body.password === 'string' && body.password.length <= 200 ? body.password : '';
  const user = (await db().query('SELECT id, password_hash, role FROM users WHERE email=$1', [email])).rows[0];
  const matches = await checkPassword(password, user?.password_hash ?? (await dummy));
  if (!user || !matches) throw new ApiError(401, 'Wrong email or password.');
  if (!(await startSession(user.id, user.password_hash))) throw new ApiError(401, 'Wrong email or password.');
  return { role: user.role as string };
});

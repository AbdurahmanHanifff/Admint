import { ApiError, post, rateLimit, text } from '../../../../lib/api';
import { hashPassword, startSession } from '../../../../lib/auth';
import { db } from '../../../../lib/db';

export const POST = post(async (body) => {
  // Global cap: forwarded IP headers are only trustworthy behind a known proxy.
  await rateLimit('signup', 100, 3600);
  const email = text(body, 'email', 200, 3).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new ApiError(400, 'Enter a valid email.');
  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < 10 || password.length > 200) throw new ApiError(400, 'Password must be 10-200 characters.');
  const role = body.role === 'advertiser' ? 'advertiser' : 'viewer';
  const result = await db().query(
    'INSERT INTO users (email, password_hash, role) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING RETURNING id',
    [email, await hashPassword(password), role],
  );
  if (!result.rowCount) throw new ApiError(409, 'That email is already registered.');
  await startSession(result.rows[0].id);
  return { role };
});

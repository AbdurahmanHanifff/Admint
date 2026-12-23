import { ApiError, post, rateLimit, requireUser } from '../../../../lib/api';
import { sendLink } from '../../../../lib/email-links';
import { mailEnabled } from '../../../../lib/mail';

export const POST = post(async () => {
  const user = await requireUser('viewer', 'advertiser', 'admin');
  if (!mailEnabled()) throw new ApiError(404, 'Email is not switched on.');
  await rateLimit(`resend:${user.id}`, 3, 3600);
  await sendLink(user.id, user.email, 'verify');
  return { message: 'Check your inbox for the confirmation link.' };
});

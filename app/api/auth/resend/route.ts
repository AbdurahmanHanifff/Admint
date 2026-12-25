import { ApiError, post, rateLimit, requireUser } from '../../../../lib/api';
import { sendLink } from '../../../../lib/email-links';
import { mailEnabled } from '../../../../lib/mail';

export const POST = post(async () => {
  const user = await requireUser('viewer', 'advertiser', 'admin');
  if (!mailEnabled()) throw new ApiError(404, 'Email is not switched on.');
  await rateLimit(`resend:${user.id}`, 3, 3600);
  if (!(await sendLink(user.id, user.email, 'verify'))) throw new ApiError(502, 'The email could not be sent. Try again later.');
  return { message: 'Check your inbox for the confirmation link.' };
});

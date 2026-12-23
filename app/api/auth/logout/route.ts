import { post } from '../../../../lib/api';
import { endSession } from '../../../../lib/auth';

export const POST = post(async () => {
  await endSession();
  return { ok: true };
});

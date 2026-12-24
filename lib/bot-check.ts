import { ApiError } from './api';

/** Cloudflare Turnstile is optional, but a partial configuration must never disable it silently. */
export const botSiteKey = () => {
  const siteKey = process.env.TURNSTILE_SITE_KEY;
  const secretKey = process.env.TURNSTILE_SECRET_KEY;
  return siteKey && secretKey ? siteKey : undefined;
};

export async function requireHuman(body: Record<string, unknown>, ip: string, expectedHostname: string) {
  const siteKey = process.env.TURNSTILE_SITE_KEY;
  const secretKey = process.env.TURNSTILE_SECRET_KEY;
  if (!siteKey && !secretKey) return;
  if (!siteKey || !secretKey) throw new ApiError(503, 'The human check is not configured correctly.');

  const token = body['cf-turnstile-response'];
  if (typeof token !== 'string' || !token || token.length > 2048) throw new ApiError(400, 'Complete the check that you are human.');
  const form = new URLSearchParams({ secret: secretKey, response: token });
  if (ip !== 'local' && ip !== 'unknown') form.set('remoteip', ip);
  let result: { success?: boolean; hostname?: string };
  try {
    const response = await fetch(process.env.TURNSTILE_VERIFY_URL || 'https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body: form, signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    result = await response.json();
  } catch (error) {
    console.error('bot check unavailable', (error as Error).message);
    throw new ApiError(503, 'The human check is unavailable. Try again shortly.');
  }
  if (result.success !== true || !result.hostname || result.hostname.toLowerCase() !== expectedHostname.toLowerCase()) {
    throw new ApiError(400, 'The human check failed. Try again.');
  }
}

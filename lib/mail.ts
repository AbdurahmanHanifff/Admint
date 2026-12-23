/** Email is optional: without these settings the app works as before, with recovery codes only. */
export const mailEnabled = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM && process.env.APP_ORIGIN);

export async function sendMail(to: string, subject: string, text: string) {
  const response = await fetch(process.env.MAIL_API_URL || 'https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text }),
    signal: AbortSignal.timeout(10_000),
  });
  // Never log the body: it holds a sign-in link.
  if (!response.ok) throw new Error(`mail provider answered ${response.status}`);
}

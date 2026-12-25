/** The server answered and refused, so what the page shows may be out of date. */
export class Refused extends Error {}

export async function send<T = Record<string, unknown>>(url: string, body: object = {}): Promise<T> {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {
    throw new Error('Could not reach AdMint. Check your connection and try again.');
  });
  const data = await response.json().catch(() => ({}));
  const message = data.error ?? 'Request failed.';
  if (!response.ok) throw response.status < 500 ? new Refused(message) : new Error(message);
  return data as T;
}

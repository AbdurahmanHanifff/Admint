import { NextResponse } from 'next/server';
import type { PoolClient } from 'pg';
import { currentUser, type Role, type User } from './auth';
import { db } from './db';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function rateLimit(key: string, limit: number, windowSeconds: number, client: Pick<PoolClient, 'query'> = db()) {
  const result = await client.query<{ hits: number }>(
    `INSERT INTO rate_limits AS r VALUES ($1, 1, now())
     ON CONFLICT (key) DO UPDATE SET
       hits = CASE WHEN r.window_start < now() - make_interval(secs => $2) THEN 1 ELSE r.hits + 1 END,
       window_start = CASE WHEN r.window_start < now() - make_interval(secs => $2) THEN now() ELSE r.window_start END
     RETURNING hits`,
    [key, windowSeconds],
  );
  if (result.rows[0].hits > limit) throw new ApiError(429, 'Too many attempts. Try again later.');
}

/** Rejects cross-site writes: the browser's Origin must match the host being called. */
function checkOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const expected = process.env.APP_ORIGIN ? new URL(process.env.APP_ORIGIN).host : request.headers.get('host');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== expected) throw new ApiError(403, 'Cross-origin request refused.');
}

type Body = Record<string, unknown>;

const MAX_BODY = 10_000;

/** Stops reading as soon as the body is too big, whatever Content-Length claims. */
async function readBody(request: Request) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      throw new ApiError(413, 'Request too large.');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function post(handler: (body: Body, request: Request) => Promise<object>) {
  return async (request: Request) => {
    try {
      checkOrigin(request);
      const text = await readBody(request);
      let body: unknown;
      try {
        body = JSON.parse(text || '{}');
      } catch {
        throw new ApiError(400, 'Invalid JSON.');
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'Invalid request.');
      return NextResponse.json(await handler(body as Body, request));
    } catch (error) {
      if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status });
      console.error(error);
      return NextResponse.json({ error: 'Something went wrong.' }, { status: 500 });
    }
  };
}

export async function requireUser(...roles: Role[]): Promise<User> {
  const user = await currentUser();
  if (!user) throw new ApiError(401, 'Please sign in.');
  if (!roles.includes(user.role)) throw new ApiError(403, 'Your account cannot do that.');
  return user;
}

export function text(body: Body, field: string, max: number, min = 1) {
  const value = typeof body[field] === 'string' ? (body[field] as string).trim() : '';
  if (value.includes('\u0000')) throw new ApiError(400, `${field} contains an invalid character.`);
  if (value.length < min || value.length > max) throw new ApiError(400, `${field} must be ${min}-${max} characters.`);
  return value;
}

export function integer(body: Body, field: string, min: number, max: number) {
  const value = Number(body[field]);
  if (!Number.isInteger(value) || value < min || value > max) throw new ApiError(400, `${field} must be a whole number from ${min} to ${max}.`);
  return value;
}

export function uuid(body: Body, field: string) {
  const value = text(body, field, 36, 36);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new ApiError(400, `${field} is invalid.`);
  return value;
}

/**
 * The client address, only from a header the host sets itself (so it cannot be spoofed).
 * Behind another trusted proxy, name its header in CLIENT_IP_HEADER.
 */
export function clientIp(request: Request) {
  const header = process.env.VERCEL ? 'x-vercel-forwarded-for' : process.env.CLIENT_IP_HEADER;
  return header ? (request.headers.get(header) ?? 'unknown') : 'local';
}

export function newPassword(body: Body, field = 'password') {
  const value = typeof body[field] === 'string' ? (body[field] as string) : '';
  if (value.length < 10 || value.length > 200) throw new ApiError(400, 'Password must be 10-200 characters.');
  return value;
}

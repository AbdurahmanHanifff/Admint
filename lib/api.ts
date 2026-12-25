import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import type { PoolClient } from 'pg';
import { NextResponse } from 'next/server';
import { currentUser, type Role, type User } from './auth';
import { db } from './db';
import { mailEnabled } from './mail';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function rateLimitKey(key: string) {
  return createHmac('sha256', process.env.DATABASE_URL!).update(key).digest('hex');
}

export async function rateLimit(key: string, limit: number, windowSeconds: number, client: Pick<PoolClient, 'query'> = db()) {
  // Pseudonymize account, email, and IP-based identifiers before persisting counters.
  // DATABASE_URL is a server-only secret; rotating it also rotates these short-lived identifiers.
  const keyDigest = rateLimitKey(key);
  const result = await client.query<{ hits: number }>(
    `INSERT INTO rate_limits AS r VALUES ($1, 1, now())
     ON CONFLICT (key) DO UPDATE SET
       hits = CASE WHEN r.window_start < now() - make_interval(secs => $2) THEN 1 ELSE r.hits + 1 END,
       window_start = CASE WHEN r.window_start < now() - make_interval(secs => $2) THEN now() ELSE r.window_start END
     RETURNING hits`,
    [keyDigest, windowSeconds],
  );
  if (result.rows[0].hits > limit) throw new ApiError(429, 'Too many attempts. Try again later.');
}

/** Rejects cross-site writes unless the complete origin (scheme, host and port) matches. */
function checkOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin || !URL.canParse(origin)) throw new ApiError(403, 'Cross-origin request refused.');
  let expectedOrigin: string;
  try {
    if (process.env.NODE_ENV === 'production' && !process.env.APP_ORIGIN) {
      throw new Error('APP_ORIGIN is required in production');
    }
    const configured = process.env.APP_ORIGIN ? new URL(process.env.APP_ORIGIN) : null;
    if (process.env.NODE_ENV === 'production' && configured?.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(configured?.hostname ?? '')) {
      throw new Error('APP_ORIGIN must use HTTPS in production');
    }
    expectedOrigin = configured ? configured.origin : new URL(request.url).origin;
  } catch {
    throw new ApiError(503, 'Secure application origin is not configured.');
  }
  if (new URL(origin).origin !== expectedOrigin) throw new ApiError(403, 'Cross-origin request refused.');
}


const MAX_BODY_BYTES = 10_000;

/** Read an untrusted request incrementally so oversized bodies are rejected before full allocation. */
async function readLimitedBody(request: Request): Promise<string> {
  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null) {
    const length = Number(declaredLength);
    if (!Number.isSafeInteger(length) || length < 0) throw new ApiError(400, 'Invalid content length.');
    if (length > MAX_BODY_BYTES) throw new ApiError(413, 'Request too large.');
  }

  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => {});
        throw new ApiError(413, 'Request too large.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new ApiError(400, 'Invalid request encoding.');
  }
}

type Body = Record<string, unknown>;

export function post(handler: (body: Body, request: Request) => Promise<object>) {
  return async (request: Request) => {
    try {
      checkOrigin(request);
      const text = await readLimitedBody(request);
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
      const detail = error as Error & { code?: string };
      console.error('api request failed', detail.code ?? detail.name ?? 'unknown');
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

/** Once email is switched on, earning and submitting need a confirmed address. */
export function requireVerified(user: User) {
  if (mailEnabled() && !user.verified) throw new ApiError(403, 'Confirm your email first. You can resend the link from your Account page.');
}

export function text(body: Body, field: string, max: number, min = 1) {
  const value = typeof body[field] === 'string' ? (body[field] as string).trim() : '';
  if (value.includes('\u0000')) throw new ApiError(400, `${field} contains an invalid character.`);
  if (value.length < min || value.length > max) throw new ApiError(400, `${field} must be ${min}-${max} characters.`);
  return value;
}

/** Parse only actual safe JSON integers; reject JavaScript coercion surprises. */
export function integer(body: Body, field: string, min: number, max: number) {
  const value = body[field];
  // JSON API integers must be actual safe JSON numbers, not booleans, nulls, arrays or numeric strings.
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new ApiError(400, `${field} must be a whole number from ${min} to ${max}.`);
  }
  return value;
}

export function uuid(body: Body, field: string) {
  const value = text(body, field, 36, 36);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new ApiError(400, `${field} is invalid.`);
  return value;
}

/** The client address, only where the host sets the header itself (so it cannot be spoofed). */
export function clientIp(request: Request) {
  const header = process.env.VERCEL ? 'x-vercel-forwarded-for' : process.env.CLIENT_IP_HEADER;
  if (!header) return 'local';
  const raw = request.headers.get(header);
  if (!raw) return 'unknown';
  // In a forwarding chain only the last entry was added by the trusted proxy; earlier ones can be forged by the client.
  const address = raw.split(',').at(-1)!.trim();
  return isIP(address) ? address : 'unknown';
}

export function newPassword(body: Body, field = 'password') {
  const value = typeof body[field] === 'string' ? (body[field] as string) : '';
  if (value.length < 10 || value.length > 200) throw new ApiError(400, 'Password must be 10-200 characters.');
  return value;
}

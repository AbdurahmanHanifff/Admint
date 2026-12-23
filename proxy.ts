import { NextResponse, type NextRequest } from 'next/server';

/** A fresh nonce per page, so injected inline scripts cannot run. */
export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  // The bot check runs in a frame from Cloudflare.
  const botCheck = process.env.TURNSTILE_SITE_KEY ? ' https://challenges.cloudflare.com' : '';
  const policy = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `style-src 'self' 'nonce-${nonce}'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
    `connect-src 'self'${botCheck}`,
    `frame-src 'self'${botCheck}`,
  ].join('; ');
  const headers = new Headers(request.headers);
  headers.set('content-security-policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
}

export const config = { matcher: ['/((?!api|_next/static|_next/image|icon.svg).*)'] };

import { NextResponse, type NextRequest } from 'next/server';
import {
  DEMO_SESSION_COOKIE,
  PROTECTED_PREFIXES,
  SESSION_COOKIE,
} from '@/lib/auth/constants';
import { LIMITS, clientIp, globalCeiling, rateLimit, rateLimitHeaders } from '@/lib/rate-limit';

/**
 * Rate-limit identity.
 *
 * `X-Forwarded-For` is client-controlled unless a proxy rewrites it, so it alone
 * is not an identity — rotating the header used to reset the bucket on every
 * request. A signed-in caller is therefore keyed by a hash of their session
 * cookie instead, which they cannot forge. Anonymous callers fall back to the IP.
 */
function hashKey(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function rateLimitKey(request: NextRequest): string {
  const session =
    request.cookies.get(SESSION_COOKIE)?.value ??
    request.cookies.get(DEMO_SESSION_COOKIE)?.value;
  if (session) return `sess:${hashKey(session.slice(-40))}`;
  return `ip:${clientIp(request.headers)}`;
}

/**
 * One pass over every request: security headers, an API rate limit, and the
 * session gate for /app and /admin.
 *
 * On the CSP: these pages are statically prerendered, and a prerendered page
 * cannot carry a per-request nonce (the script tags are baked in at build time).
 * A nonce policy therefore blocks every Next chunk — verified, not assumed. So
 * script-src allows `'self'` plus inline, which is what Next's bootstrap needs,
 * and every other directive stays tight. `docs/SECURITY.md` records the
 * trade-off and the upgrade (SSR + nonce) if the site ever goes dynamic.
 */

const isDev = process.env.NODE_ENV !== 'production';

function buildCsp(): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      "'unsafe-inline'",
      // Firebase Auth's popup helper.
      'https://apis.google.com',
      'https://www.gstatic.com',
      // Dev only: webpack's HMR runtime needs eval.
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    // Inline style attributes are used heavily by the glass engine and Framer
    // Motion; there is no nonce mechanism for style attributes.
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': [
      "'self'",
      'data:',
      'blob:',
      'https://*.googleusercontent.com',
      'https://firebasestorage.googleapis.com',
      'https://*.firebasestorage.app',
      // Firebase Auth's sign-in helper loads a tracking pixel from here; without
      // it the console shows a CSP violation on every login page.
      'https://www.google.com',
      'https://www.gstatic.com',
    ],
    'font-src': ["'self'", 'data:'],
    'connect-src': [
      "'self'",
      'https://identitytoolkit.googleapis.com',
      'https://securetoken.googleapis.com',
      'https://firebasestorage.googleapis.com',
      'https://*.firebasestorage.app',
      'https://*.googleapis.com',
      'https://apis.google.com',
      ...(isDev ? ['ws:', 'wss:'] : []),
    ],
    'frame-src': ["'self'", 'https://accounts.google.com', 'https://*.firebaseapp.com'],
    'frame-ancestors': ["'none'"],
    'form-action': ["'self'"],
    'base-uri': ["'self'"],
    'object-src': ["'none'"],
    'manifest-src': ["'self'"],
    'worker-src': ["'self'", 'blob:'],
  };

  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}

function applySecurityHeaders(response: NextResponse, csp: string): void {
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  );
  // `same-origin-allow-popups` is required: the Google sign-in popup must keep
  // a handle back to this window.
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  response.headers.set('X-DNS-Prefetch-Control', 'off');
  if (!isDev) {
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains; preload',
    );
  }
}

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function middleware(request: NextRequest) {
  const csp = buildCsp();

  const { pathname } = request.nextUrl;

  /* ---------------- API: rate limit + headers ---------------- */
  if (pathname.startsWith('/api/')) {
    // Reading the session is a cookie lookup the UI does on every page load;
    // rate-limiting it would silently degrade a signed-in user to "anonymous".
    // The expensive, abusable call (POST: the token exchange) keeps its own
    // limit inside the route handler.
    const isSessionRead = pathname === '/api/auth/session' && request.method === 'GET';
    if (isSessionRead) {
      const response = NextResponse.next();
      applySecurityHeaders(response, csp);
      return response;
    }

    // Parsing costs money per call, so it gets its own tighter budget.
    const limit = pathname.startsWith('/api/parse-ride') ? LIMITS.upload : LIMITS.api;
    // Instance-wide ceiling first: rotating the per-key identity cannot dodge it.
    const ceiling = globalCeiling();
    const result = ceiling.ok
      ? rateLimit({
          key: `${pathname.startsWith('/api/parse-ride') ? 'parse' : 'api'}:${rateLimitKey(request)}`,
          limit: limit.limit,
          windowMs: limit.windowMs,
        })
      : ceiling;
    if (!result.ok) {
      const blocked = NextResponse.json(
        { error: 'rate_limited', message: 'Too many requests. Try again shortly.' },
        { status: 429 },
      );
      for (const [header, value] of Object.entries(rateLimitHeaders(result))) {
        blocked.headers.set(header, value);
      }
      applySecurityHeaders(blocked, csp);
      return blocked;
    }

    const response = NextResponse.next();
    for (const [header, value] of Object.entries(rateLimitHeaders(result))) {
      response.headers.set(header, value);
    }
    applySecurityHeaders(response, csp);
    return response;
  }

  /* ---------------- pages: session gate ---------------- */
  if (isProtected(pathname)) {
    const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
    const hasDemoSession = Boolean(request.cookies.get(DEMO_SESSION_COOKIE)?.value);

    if (!hasSession && !hasDemoSession) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.search = `?next=${encodeURIComponent(pathname)}`;
      const redirect = NextResponse.redirect(loginUrl);
      applySecurityHeaders(redirect, csp);
      return redirect;
    }
  }

  const response = NextResponse.next();
  applySecurityHeaders(response, csp);
  return response;
}

export const config = {
  matcher: [
    /*
     * Everything except Next's own assets and static files. Keeps the edge
     * function off the hot path for images, fonts and build output.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)',
  ],
};

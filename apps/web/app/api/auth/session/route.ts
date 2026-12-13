import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import {
  adminEmails,
  getAdminAuth,
  isAdminConfigured,
} from '@/lib/firebase/admin';
import {
  DEMO_SESSION_COOKIE,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from '@/lib/auth/constants';
import { ALLOWED_DOMAIN, isAllowedEmail, isOwnerEmail } from '@/lib/auth/domain';
import { LIMITS, clientIp, rateLimit, rateLimitHeaders } from '@/lib/rate-limit';
import { getAdminFirestore } from '@/lib/firebase/admin';

/**
 * CSRF, double-submit style.
 *
 * A readable cookie holds a random token; the page sends the same value in
 * `x-csrf-token`. A cross-site form post cannot read the cookie, so it cannot
 * produce the header. `SameSite=Lax` on the session cookie is the second lock.
 */
const CSRF_COOKIE = '__csrf';
const CSRF_HEADER = 'x-csrf-token';

/**
 * Session exchange.
 *
 * The browser signs in with Firebase (Google popup) and gets an ID token. That
 * token is worth nothing on the server until it is verified, so this route
 * verifies it with the Admin SDK and mints an HttpOnly session cookie. The
 * middleware then only has to look for the cookie — no trust in client state.
 *
 * Without Admin credentials the route answers 503 and the app runs in demo mode,
 * which the login page states on screen.
 */

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const limited = rateLimit({
    key: `session:${clientIp(request.headers)}`,
    limit: LIMITS.session.limit,
    windowMs: LIMITS.session.windowMs,
  });
  const headers = rateLimitHeaders(limited);

  if (!limited.ok) {
    return NextResponse.json(
      { error: 'too_many_attempts', message: 'Too many attempts. Give it a minute.' },
      { status: 429, headers },
    );
  }

  const csrfCookie = request.cookies.get(CSRF_COOKIE)?.value;
  const csrfHeader = request.headers.get(CSRF_HEADER);
  if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
    console.warn('[auth] csrf rejected for', clientIp(request.headers));
    return NextResponse.json(
      { error: 'session_expired', message: 'Your session expired. Reload the page and try again.' },
      { status: 403, headers },
    );
  }

  if (!isAdminConfigured()) {
    console.warn('[auth] session route called with no Admin credentials');
    return NextResponse.json(
      { error: 'sign_in_unavailable', message: 'Sign-in is not available yet.' },
      { status: 503, headers },
    );
  }

  let idToken: unknown;
  try {
    const body: unknown = await request.json();
    idToken = typeof body === 'object' && body !== null ? (body as { idToken?: unknown }).idToken : undefined;
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400, headers });
  }

  if (typeof idToken !== 'string' || idToken.length < 20) {
    return NextResponse.json({ error: 'invalid_token' }, { status: 400, headers });
  }

  const auth = getAdminAuth();
  if (!auth) {
    return NextResponse.json({ error: 'sign_in_unavailable' }, { status: 503, headers });
  }

  try {
    const decoded = await auth.verifyIdToken(idToken, true);

    if (!isAllowedEmail(decoded.email)) {
      console.warn('[auth] rejected non-campus account:', decoded.email);
      return NextResponse.json(
        { error: 'wrong_domain', message: 'Only campus Google accounts can sign in.' },
        { status: 403, headers },
      );
    }

    const sessionCookie = await auth.createSessionCookie(idToken, {
      expiresIn: SESSION_MAX_AGE_SECONDS * 1000,
    });

    const role = adminEmails().includes((decoded.email ?? '').toLowerCase()) ? 'admin' : 'member';

    // The owner exception is a real hole in the "students only" rule: record it.
    if (isOwnerEmail(decoded.email)) {
      const ip = clientIp(request.headers);
      console.warn('[auth] owner exception used by', decoded.email, 'from', ip);
      const db = getAdminFirestore();
      void db
        ?.collection('auditLog')
        .add({
          actor: decoded.email,
          action: 'auth.owner_exception',
          target: 'session',
          detail: `ip ${ip}`,
          at: new Date().toISOString(),
        })
        .catch(() => undefined);
    }

    const response = NextResponse.json(
      { mode: 'admin', email: decoded.email ?? null, role },
      { headers },
    );
    response.cookies.set(SESSION_COOKIE, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    response.cookies.delete(DEMO_SESSION_COOKIE);
    return response;
  } catch (cause) {
    const code =
      typeof cause === 'object' && cause && 'code' in cause
        ? String((cause as { code?: unknown }).code)
        : 'unknown';
    const detail = cause instanceof Error ? cause.message : String(cause);
    console.error(`[session] refused: ${code} — ${detail.slice(0, 200)}`);

    const serverSide = /credential|pem|decoder|private key|ENOTFOUND|ECONN|network/i.test(detail);
    return NextResponse.json(
      serverSide
        ? { error: 'server_config', reason: code, message: 'Sign-in is not configured correctly on the server. Please contact the admin.' }
        : { error: 'session_expired', reason: code, message: 'Your session expired. Sign in again.' },
      { status: serverSide ? 503 : 401, headers },
    );
  }
}

export async function GET(request: NextRequest) {
  const demo = request.cookies.get(DEMO_SESSION_COOKIE)?.value === '1';
  const existingCsrf = request.cookies.get(CSRF_COOKIE)?.value;

  /** Every read of the session makes sure the browser holds a CSRF token. */
  const respond = (body: Record<string, unknown>) => {
    const response = NextResponse.json(body);
    if (!existingCsrf) {
      response.cookies.set(CSRF_COOKIE, randomUUID(), {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 12,
      });
    }
    return response;
  };

  const anonymous = { mode: demo ? 'demo' : 'anonymous', email: null, role: 'member' };

  if (!isAdminConfigured()) return respond(anonymous);

  const cookie = request.cookies.get(SESSION_COOKIE)?.value;
  if (!cookie) return respond(anonymous);

  const auth = getAdminAuth();
  if (!auth) return respond(anonymous);

  try {
    const decoded = await auth.verifySessionCookie(cookie, true);
    const role = adminEmails().includes((decoded.email ?? '').toLowerCase()) ? 'admin' : 'member';
    return respond({ mode: 'admin', email: decoded.email ?? null, role });
  } catch {
    return respond(anonymous);
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE);
  response.cookies.delete(DEMO_SESSION_COOKIE);
  return response;
}

import { NextResponse, type NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { getAdminAuth } from '@/lib/firebase/admin';
import { SESSION_COOKIE } from '@/lib/auth/constants';
import { fileIncident } from '@/lib/admin/actions';
import { alert } from '@/lib/alert';
import { clientIp, rateLimit } from '@/lib/rate-limit';

/**
 * POST /api/reports — a student reports a trip.
 *
 * Verified with the session cookie (the same HttpOnly cookie the middleware
 * uses), written with the Admin SDK so the record cannot be edited or deleted
 * by the reporter afterwards. Only the admin surface can read it back.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CATEGORIES = new Set([
  'no-show',
  'unsafe-driving',
  'harassment',
  'fare-dispute',
  'wrong-ride',
  'other',
]);

export async function POST(request: NextRequest) {
  const limited = rateLimit({
    key: `reports:${clientIp(request.headers)}`,
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'rate_limited', message: 'You have filed several reports already. Try again later.' },
      { status: 429 },
    );
  }

  const auth = getAdminAuth();
  if (!auth) {
    return NextResponse.json(
      { error: 'unavailable', message: 'Reporting is unavailable right now.' },
      { status: 503 },
    );
  }

  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!session) {
    return NextResponse.json(
      { error: 'sign_in', message: 'Sign in again to file a report.' },
      { status: 401 },
    );
  }

  let reporter: { uid: string; email: string | null };
  try {
    const decoded = await auth.verifySessionCookie(session, true);
    reporter = { uid: decoded.uid, email: decoded.email ?? null };
  } catch {
    return NextResponse.json(
      { error: 'sign_in', message: 'Your session has expired. Sign in again.' },
      { status: 401 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    rideId?: string;
    againstUid?: string;
    category?: string;
    detail?: string;
    severity?: string;
  } | null;

  if (!body?.detail || body.detail.trim().length < 10) {
    return NextResponse.json(
      { error: 'too_short', message: 'Tell us what happened in a sentence or two.' },
      { status: 400 },
    );
  }
  if (!body.category || !CATEGORIES.has(body.category)) {
    return NextResponse.json({ error: 'bad_category', message: 'Pick a category.' }, { status: 400 });
  }

  const severity =
    body.category === 'harassment' || body.category === 'unsafe-driving' ? 'high' : 'medium';

  try {
    const { id } = await fileIncident({
      reporter,
      rideId: body.rideId ?? null,
      againstUid: body.againstUid ?? null,
      category: body.category,
      detail: body.detail,
      severity,
    });

    if (severity === 'high') {
      await alert(
        'Safety report filed',
        `${body.category} on ride ${body.rideId ?? 'n/a'} — report ${id}`,
        'critical',
      );
    }

    return NextResponse.json({ ok: true, id });
  } catch {
    return NextResponse.json(
      { error: 'failed', message: 'Could not file that report. Try again.' },
      { status: 500 },
    );
  }
}

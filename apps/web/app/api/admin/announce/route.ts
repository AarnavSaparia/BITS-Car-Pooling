import { NextResponse, type NextRequest } from 'next/server';
import { AdminAuthError, requireAdmin } from '@/lib/admin/guard';
import { announce, recentAudit } from '@/lib/admin/actions';
import { LIMITS, clientIp, rateLimit } from '@/lib/rate-limit';

/**
 * /api/admin/announce
 *
 *   POST { audience: 'all' | 'user', uid?, title, body }
 *   GET  → the recent audit log
 *
 * Delivery is in-app (Firestore), not email: no mail provider is wired up, and
 * pretending otherwise would be a lie in the UI.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function fail(cause: unknown) {
  if (cause instanceof AdminAuthError) {
    return NextResponse.json({ error: 'not_authorised', message: cause.message }, { status: cause.status });
  }
  return NextResponse.json(
    { error: 'admin_action_failed', message: cause instanceof Error ? cause.message : 'Unknown error.' },
    { status: 400 },
  );
}

export async function POST(request: NextRequest) {
  const limited = rateLimit({
    key: `announce:${clientIp(request.headers)}`,
    limit: 20,
    windowMs: LIMITS.api.windowMs,
  });
  if (!limited.ok) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  try {
    const actor = await requireAdmin();
    const body = (await request.json()) as {
      audience?: 'all' | 'user';
      uid?: string;
      title?: string;
      body?: string;
    };

    if (body.audience !== 'all' && body.audience !== 'user') {
      return NextResponse.json({ error: 'invalid_audience' }, { status: 400 });
    }
    if (!body.title?.trim() || !body.body?.trim()) {
      return NextResponse.json(
        { error: 'invalid_input', message: 'A message needs a title and a body.' },
        { status: 400 },
      );
    }

    const result = await announce(actor, {
      audience: body.audience,
      uid: body.uid,
      title: body.title,
      body: body.body,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (cause) {
    return fail(cause);
  }
}

export async function GET() {
  try {
    await requireAdmin();
    const entries = await recentAudit(30);
    return NextResponse.json({ entries }, { headers: { 'cache-control': 'no-store' } });
  } catch (cause) {
    return fail(cause);
  }
}

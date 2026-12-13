import { NextResponse, type NextRequest } from 'next/server';
import { AdminAuthError, requireAdmin } from '@/lib/admin/guard';
import { listUsers, preProvision, removeUser, setUserDisabled } from '@/lib/admin/actions';
import { LIMITS, clientIp, rateLimit } from '@/lib/rate-limit';

/**
 * /api/admin/users
 *
 *   GET            → the roster
 *   POST           → pre-provision a student (profile stub, keyed by email)
 *   DELETE ?uid=   → remove a student: account, profile, hosted rides, seats
 *   PATCH  ?uid=   → suspend / restore
 *
 * Every branch starts with `requireAdmin()`: the Admin SDK bypasses Firestore
 * rules, so this check is the whole security boundary.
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

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const users = await listUsers(Number(new URL(request.url).searchParams.get('limit') ?? 100));
    return NextResponse.json({ users }, { headers: { 'cache-control': 'no-store' } });
  } catch (cause) {
    return fail(cause);
  }
}

export async function POST(request: NextRequest) {
  const limited = rateLimit({ key: `admin:${clientIp(request.headers)}`, limit: LIMITS.api.limit, windowMs: LIMITS.api.windowMs });
  if (!limited.ok) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  try {
    const actor = await requireAdmin();
    const body = (await request.json()) as {
      email?: string;
      displayName?: string;
      campus?: string;
      hostel?: string;
    };
    if (!body.email || !body.displayName || !body.campus) {
      return NextResponse.json(
        { error: 'invalid_input', message: 'email, displayName and campus are required.' },
        { status: 400 },
      );
    }
    const result = await preProvision(actor, {
      email: body.email,
      displayName: body.displayName,
      campus: body.campus,
      hostel: body.hostel,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (cause) {
    return fail(cause);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const actor = await requireAdmin();
    const uid = new URL(request.url).searchParams.get('uid');
    if (!uid) return NextResponse.json({ error: 'missing_uid' }, { status: 400 });
    // Refuse to let an admin delete themselves by accident.
    if (uid === actor.uid) {
      return NextResponse.json(
        { error: 'self_delete', message: 'You cannot remove your own admin account.' },
        { status: 400 },
      );
    }
    const result = await removeUser(actor, uid);
    return NextResponse.json({ ok: true, ...result });
  } catch (cause) {
    return fail(cause);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const actor = await requireAdmin();
    const uid = new URL(request.url).searchParams.get('uid');
    const body = (await request.json()) as { disabled?: boolean };
    if (!uid || typeof body.disabled !== 'boolean') {
      return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
    }
    await setUserDisabled(actor, uid, body.disabled);
    return NextResponse.json({ ok: true });
  } catch (cause) {
    return fail(cause);
  }
}

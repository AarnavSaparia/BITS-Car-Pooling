import { NextResponse, type NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { getAdminAuth, isAdminConfigured } from '@/lib/firebase/admin';
import { deleteOwnAccount } from '@/lib/admin/actions';
import { SESSION_COOKIE } from '@/lib/auth/constants';

/**
 * POST /api/account/delete
 *
 * The "delete my data" right the Privacy Policy promises. Authorised by the
 * caller's own verified session — not by an admin, and not by anything the
 * client says about itself.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(_request: NextRequest) {
  if (!isAdminConfigured()) {
    return NextResponse.json(
      {
        error: 'not_configured',
        message: 'Account deletion needs the Firebase Admin credentials on the server.',
      },
      { status: 503 },
    );
  }

  const store = await cookies();
  const session = store.get(SESSION_COOKIE)?.value;
  if (!session) return NextResponse.json({ error: 'not_signed_in' }, { status: 401 });

  const auth = getAdminAuth();
  if (!auth) return NextResponse.json({ error: 'not_configured' }, { status: 503 });

  try {
    const decoded = await auth.verifySessionCookie(session, true);
    await deleteOwnAccount(decoded.uid, decoded.email ?? 'unknown');
    const response = NextResponse.json({ ok: true });
    response.cookies.delete(SESSION_COOKIE);
    return response;
  } catch (cause) {
    return NextResponse.json(
      { error: 'delete_failed', message: cause instanceof Error ? cause.message : 'Could not delete.' },
      { status: 400 },
    );
  }
}

import { NextResponse, type NextRequest } from 'next/server';
import { AdminAuthError, requireAdmin } from '@/lib/admin/guard';
import { listIncidents, resolveIncident } from '@/lib/admin/actions';

/**
 * /api/admin/incidents
 *   GET   → open and recent reports
 *   PATCH { id, note } → mark resolved
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function fail(cause: unknown) {
  if (cause instanceof AdminAuthError) {
    return NextResponse.json({ error: 'not_authorised', message: cause.message }, { status: cause.status });
  }
  return NextResponse.json(
    { error: 'failed', message: cause instanceof Error ? cause.message : 'Unknown error.' },
    { status: 400 },
  );
}

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ incidents: await listIncidents(50) });
  } catch (cause) {
    return fail(cause);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const actor = await requireAdmin();
    const body = (await request.json().catch(() => null)) as { id?: string; note?: string } | null;
    if (!body?.id) {
      return NextResponse.json({ error: 'bad_request', message: 'Missing id.' }, { status: 400 });
    }
    await resolveIncident(actor, body.id, body.note ?? '');
    return NextResponse.json({ ok: true });
  } catch (cause) {
    return fail(cause);
  }
}

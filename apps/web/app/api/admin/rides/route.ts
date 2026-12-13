import { NextResponse, type NextRequest } from 'next/server';
import { AdminAuthError, requireAdmin } from '@/lib/admin/guard';
import { createRideFor, deleteRide } from '@/lib/admin/actions';

/**
 * /api/admin/rides
 *
 *   POST   → post a ride on behalf of any student (attributed to them)
 *   DELETE ?id= → remove any ride
 *
 * Admin-only, server-verified, audited.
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
  try {
    const actor = await requireAdmin();
    const body = (await request.json()) as Record<string, unknown>;

    const hostUid = String(body.hostUid ?? '');
    const origin = String(body.origin ?? '');
    const destination = String(body.destination ?? '');
    const departAt = String(body.departAt ?? '');

    if (!hostUid || !origin || !destination) {
      return NextResponse.json(
        { error: 'invalid_input', message: 'hostUid, origin and destination are required.' },
        { status: 400 },
      );
    }
    if (Number.isNaN(Date.parse(departAt))) {
      return NextResponse.json(
        { error: 'invalid_input', message: 'departAt must be an ISO date-time.' },
        { status: 400 },
      );
    }

    const result = await createRideFor(actor, {
      hostUid,
      origin,
      destination,
      departAt,
      flexWindowMinutes: Number(body.flexWindowMinutes ?? 60),
      totalSeats: Number(body.totalSeats ?? 4),
      totalFare: Number(body.totalFare ?? 0),
      luggageCapacity: Number(body.luggageCapacity ?? 2),
      vehicle: String(body.vehicle ?? 'SU_CAB'),
      notes: typeof body.notes === 'string' ? body.notes : undefined,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (cause) {
    return fail(cause);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const actor = await requireAdmin();
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'missing_id' }, { status: 400 });
    await deleteRide(actor, id);
    return NextResponse.json({ ok: true });
  } catch (cause) {
    return fail(cause);
  }
}

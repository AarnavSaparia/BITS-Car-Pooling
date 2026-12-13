import { NextResponse, type NextRequest } from 'next/server';
import { AdminAuthError, requireAdmin } from '@/lib/admin/guard';
import { listUsers } from '@/lib/admin/actions';
import { getAdminFirestore } from '@/lib/firebase/admin';

/**
 * GET /api/admin/export?what=users|rides
 *
 * The cheap half of a backup: a CSV you can keep off-platform. It is not a
 * substitute for a Firestore export (see scripts/backup-firestore.sh) — it
 * carries rows, not the schema or subcollections.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
  } catch (cause) {
    if (cause instanceof AdminAuthError) {
      return NextResponse.json({ error: 'not_authorised', message: cause.message }, { status: cause.status });
    }
    return NextResponse.json({ error: 'failed' }, { status: 400 });
  }

  const what = new URL(request.url).searchParams.get('what') ?? 'users';
  const stamp = new Date().toISOString().slice(0, 10);
  let header: string[] = [];
  let rows: string[][] = [];

  if (what === 'users') {
    header = ['uid', 'email', 'displayName', 'campus', 'hostel', 'ridesHosted', 'lastSignIn', 'disabled'];
    const users = await listUsers(1000);
    rows = users.map((user) => [
      user.uid,
      user.email ?? '',
      user.displayName ?? '',
      user.campus ?? '',
      user.hostel ?? '',
      String(user.ridesHosted ?? 0),
      user.lastSignIn ?? '',
      user.disabled ? 'yes' : 'no',
    ]);
  } else {
    const db = getAdminFirestore();
    if (!db) {
      return NextResponse.json({ error: 'unavailable', message: 'Admin access is not configured.' }, { status: 503 });
    }
    header = ['id', 'hostId', 'hostName', 'origin', 'destination', 'departAt', 'seatsTaken', 'totalSeats', 'totalFare', 'status'];
    const snapshot = await db.collection('rides').limit(5000).get();
    rows = snapshot.docs.map((entry) => {
      const data = entry.data();
      return [
        entry.id,
        String(data.hostId ?? ''),
        String(data.hostName ?? ''),
        String(data.origin ?? ''),
        String(data.destination ?? ''),
        String(data.departAt ?? ''),
        String(data.seatsTaken ?? 0),
        String(data.totalSeats ?? 0),
        String(data.totalFare ?? 0),
        String(data.status ?? ''),
      ];
    });
  }

  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');

  return new NextResponse(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="bits-carpool-${what}-${stamp}.csv"`,
      'cache-control': 'no-store',
    },
  });
}

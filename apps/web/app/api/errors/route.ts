import { NextResponse, type NextRequest } from 'next/server';
import { alert } from '@/lib/alert';
import { LIMITS, clientIp, rateLimit } from '@/lib/rate-limit';

/**
 * Client-side error sink.
 *
 * A crash in a student's browser is invisible to the server otherwise. This
 * takes the report, logs it, and escalates repeated failures to the alert
 * channel so you find out before a friend tells you.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const limited = rateLimit({
    key: `errors:${clientIp(request.headers)}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (!limited.ok) return NextResponse.json({ ok: false }, { status: 429 });

  const body = (await request.json().catch(() => null)) as {
    message?: string;
    stack?: string;
    path?: string;
    kind?: string;
  } | null;

  if (!body?.message) return NextResponse.json({ ok: false }, { status: 400 });

  const message = body.message.slice(0, 300);
  const path = (body.path ?? '/').slice(0, 120);

  console.error(`[client-error] ${body.kind ?? 'error'} ${path} :: ${message}`);

  if (/firebase|firestore|chunk|undefined is not|cannot read/i.test(message)) {
    await alert('Client crash', `${path} — ${message}`, 'warn');
  }

  return NextResponse.json({ ok: true });
}

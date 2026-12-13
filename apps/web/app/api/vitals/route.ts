import { NextResponse, type NextRequest } from 'next/server';
import { LIMITS, clientIp, rateLimit } from '@/lib/rate-limit';

/**
 * Real-user metrics sink.
 *
 * Lab scores lie: a Lighthouse 98 on a laptop says nothing about a mid-range
 * Android on campus wifi. This takes the browser's own numbers and puts them in
 * the server log, where they can be read without adding an analytics vendor.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const limited = rateLimit({
    key: `vitals:${clientIp(request.headers)}`,
    limit: LIMITS.api.limit,
    windowMs: LIMITS.api.windowMs,
  });
  if (!limited.ok) return NextResponse.json({ ok: false }, { status: 429 });

  const body = (await request.json().catch(() => null)) as {
    name?: string;
    value?: number;
    rating?: string;
    path?: string;
  } | null;

  if (!body?.name || typeof body.value !== 'number') {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // One line per metric, greppable.
  console.log(
    `[vitals] ${body.name}=${Math.round(body.value)}ms rating=${body.rating ?? 'n/a'} path=${body.path ?? '/'}`,
  );

  return NextResponse.json({ ok: true });
}

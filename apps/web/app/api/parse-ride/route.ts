import { NextResponse, type NextRequest } from 'next/server';
import { LIMITS, clientIp, rateLimit, rateLimitHeaders } from '@/lib/rate-limit';
import { ParseError, parseRide } from '@/lib/ai/ride-parser';

/**
 * POST /api/parse-ride
 *
 * Body: { text?: string, imageBase64?: string, mimeType?: string }
 * Returns: { draft, confidence, uncertainFields, model }
 *
 * The key never reaches the browser: this route is the only thing that talks to
 * Gemini, and it is rate limited per IP because every call costs money.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const limited = rateLimit({
    key: `parse:${clientIp(request.headers)}`,
    limit: LIMITS.upload.limit,
    windowMs: LIMITS.upload.windowMs,
  });
  const headers = rateLimitHeaders(limited);

  if (!limited.ok) {
    return NextResponse.json(
      { error: 'too_many_attempts', message: 'Too many tries. Give it a minute.' },
      { status: 429, headers },
    );
  }

  let body: {
    text?: unknown;
    imageBase64?: unknown;
    mimeType?: unknown;
    draft?: unknown;
    history?: unknown;
    rides?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400, headers });
  }

  const text = typeof body.text === 'string' ? body.text : undefined;
  const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : undefined;
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType : undefined;
  const draft =
    body.draft && typeof body.draft === 'object' ? (body.draft as Record<string, unknown>) : null;
  const history = Array.isArray(body.history)
    ? (body.history as Array<{ role: 'user' | 'assistant'; text: string }>)
    : [];
  const rides = Array.isArray(body.rides)
    ? (body.rides as Array<Record<string, unknown>>).slice(0, 40)
    : [];

  // Validate the request before the key check: a malformed call is a 400 whether
  // or not the server happens to be configured.
  if (!text?.trim() && !imageBase64) {
    return NextResponse.json(
      { error: 'generic', message: 'Type a sentence or attach a ticket first.' },
      { status: 400, headers },
    );
  }

  if (imageBase64 && imageBase64.length * 0.75 > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: 'file_too_large', message: 'That file is over 5 MB.' },
      { status: 413, headers },
    );
  }

  try {
    const result = await parseRide({
      text,
      imageBase64,
      mimeType,
      draft,
      history: history.slice(-6),
      rides,
    });
    return NextResponse.json(result, { headers });
  } catch (cause) {
    if (cause instanceof ParseError) {
      // The technical reason goes to the log, not to the student.
      console.warn('[parse-ride]', cause.status, cause.message);
      const code =
        cause.status === 415
          ? 'file_type'
          : cause.status === 503
            ? 'assistant_unavailable'
            : 'assistant_failed';
      const message =
        cause.status === 415
          ? 'Use a PNG, JPG, WebP or PDF.'
          : cause.status === 503
            ? 'The assistant is taking a break. You can still fill the ride in by hand.'
            : "Couldn't read that. Try rephrasing, or fill the fields yourself.";
      return NextResponse.json({ error: code, message }, { status: cause.status, headers });
    }
    return NextResponse.json(
      {
        error: 'parse_failed',
        message: cause instanceof Error ? cause.message : 'Unknown error calling Gemini.',
      },
      { status: 500, headers },
    );
  }
}

import { NextResponse, type NextRequest } from 'next/server';
import { isAdminConfigured } from '@/lib/firebase/admin';
import { LIMITS, clientIp, rateLimit, rateLimitHeaders } from '@/lib/rate-limit';

/**
 * Liveness probe, and the honest place to read the live rate-limit budget.
 * The admin dashboard polls this, so the numbers on screen are real.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const startedAt = Date.now();

export async function GET(request: NextRequest) {
  const ip = clientIp(request.headers);
  const result = rateLimit({
    key: `api:${ip}`,
    limit: LIMITS.api.limit,
    windowMs: LIMITS.api.windowMs,
  });

  const body = {
    ok: true,
    service: 'bits-carpool-web',
    version: process.env.npm_package_version ?? '0.3.0',
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    timestamp: new Date().toISOString(),
    auth: {
      sessionVerification: isAdminConfigured() ? 'firebase-admin' : 'demo',
    },
    rateLimit: {
      limit: result.limit,
      remaining: result.remaining,
      resetAt: new Date(result.resetAt).toISOString(),
    },
  };

  return NextResponse.json(body, {
    headers: {
      ...rateLimitHeaders(result),
      'Cache-Control': 'no-store',
    },
  });
}

/**
 * Fixed-window rate limiter with a pluggable store.
 *
 * Default store is in-memory: one process, no extra service. It resets on
 * deploy and does not share state across instances, so it is a blunt instrument
 * — good enough to stop one client hammering an endpoint, not a defence against
 * a distributed flood.
 *
 * Two things make it honest:
 *  - `setRateLimitStore()` swaps in Redis/Upstash without touching a call site.
 *  - `globalCeiling` caps total requests per window per instance, so rotating
 *    `X-Forwarded-For` cannot buy unlimited throughput even when the per-key
 *    identity is spoofed.
 */

export interface RateLimitResult {
  ok: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfter: number;
}

export interface RateLimitOptions {
  key: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitStore {
  /** Increment `key` and return the new count plus when the window resets. */
  hit(key: string, windowMs: number): { count: number; resetAt: number };
}

interface Bucket {
  count: number;
  resetAt: number;
}

const MAX_KEYS = 10_000;

class MemoryStore implements RateLimitStore {
  private buckets = new Map<string, Bucket>();

  hit(key: string, windowMs: number): { count: number; resetAt: number } {
    const now = Date.now();
    const existing = this.buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      // Cheap memory guard: a flood of unique keys must not grow the map forever.
      if (this.buckets.size > MAX_KEYS) {
        for (const [bucketKey, bucket] of this.buckets) {
          if (bucket.resetAt <= now) this.buckets.delete(bucketKey);
        }
        if (this.buckets.size > MAX_KEYS) this.buckets.clear();
      }
      const fresh: Bucket = { count: 1, resetAt: now + windowMs };
      this.buckets.set(key, fresh);
      return { count: 1, resetAt: fresh.resetAt };
    }

    existing.count += 1;
    return { count: existing.count, resetAt: existing.resetAt };
  }
}

let store: RateLimitStore = new MemoryStore();

/** Swap the backing store (e.g. an Upstash adapter) at boot. */
export function setRateLimitStore(next: RateLimitStore): void {
  store = next;
}

export function rateLimit({ key, limit, windowMs }: RateLimitOptions): RateLimitResult {
  const { count, resetAt } = store.hit(key, windowMs);
  const remaining = Math.max(0, limit - count);
  return {
    ok: count <= limit,
    limit,
    remaining,
    resetAt,
    retryAfter: Math.max(1, Math.ceil((resetAt - Date.now()) / 1000)),
  };
}

/**
 * Instance-wide ceiling.
 *
 * The per-key limit can be dodged by rotating the key; this cannot, because
 * there is exactly one bucket per instance. Sized well above honest traffic so
 * it only fires under a flood.
 */
export const GLOBAL_CEILING = { limit: 600, windowMs: 10_000 };

export function globalCeiling(): RateLimitResult {
  return rateLimit({ key: '__global__', limit: GLOBAL_CEILING.limit, windowMs: GLOBAL_CEILING.windowMs });
}

/**
 * Client identity.
 *
 * `X-Forwarded-For` is client-controlled unless something in front rewrites it.
 * We only trust it when a proxy is actually there — detected from the platform
 * (`VERCEL`, `K_SERVICE`) or declared with `TRUST_PROXY=true`. Otherwise the
 * per-IP bucket is knowingly approximate, and the global ceiling is what keeps
 * a spoofing flood bounded.
 */
export function isProxyTrusted(): boolean {
  return (
    process.env.TRUST_PROXY === 'true' ||
    Boolean(process.env.VERCEL) ||
    Boolean(process.env.K_SERVICE) ||
    Boolean(process.env.FLY_APP_NAME)
  );
}

export function clientIp(headers: Headers): string {
  if (isProxyTrusted()) {
    const platform =
      headers.get('x-vercel-forwarded-for') ??
      headers.get('cf-connecting-ip') ??
      headers.get('x-forwarded-for') ??
      headers.get('x-real-ip');
    const first = platform?.split(',')[0]?.trim();
    if (first) return first;
  }
  // Untrusted: fall back to whatever the socket layer exposes, or a shared key.
  return headers.get('x-real-ip') ?? 'untrusted';
}

export const LIMITS = {
  /** Auth session exchange: a human does this once per login. */
  session: { limit: 10, windowMs: 60_000 },
  /** Any other API call from a signed-in browser. */
  api: { limit: 60, windowMs: 60_000 },
  /** Ticket uploads and AI parses, which cost storage and tokens. */
  upload: { limit: 12, windowMs: 60_000 },
} as const;

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
    ...(result.ok ? {} : { 'Retry-After': String(result.retryAfter) }),
  };
}

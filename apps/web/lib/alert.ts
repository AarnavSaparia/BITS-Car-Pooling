/**
 * Out-of-band alerting.
 *
 * One place that decides how a failure reaches a human. With
 * ALERT_WEBHOOK_URL set it posts to Slack/Discord/anything that accepts JSON;
 * without it, it writes a loud log line, so nothing is silently swallowed.
 *
 * Never throws: alerting must not be able to take a request down with it.
 */

export type AlertLevel = 'info' | 'warn' | 'critical';

const seen = new Map<string, number>();
const DEDUPE_MS = 5 * 60 * 1000;

export async function alert(
  title: string,
  detail: string,
  level: AlertLevel = 'warn',
): Promise<void> {
  const key = `${level}:${title}`;
  const now = Date.now();
  const last = seen.get(key) ?? 0;

  // One page per incident per five minutes, not one per request.
  if (now - last < DEDUPE_MS) return;
  seen.set(key, now);

  const line = `[alert:${level}] ${title} — ${detail}`;
  if (level === 'critical') console.error(line);
  else console.warn(line);

  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url) return;

  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        text: `*${level.toUpperCase()}* · BITS Carpool\n${title}\n${detail}`,
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    /* the alert channel being down must never break the app */
  }
}

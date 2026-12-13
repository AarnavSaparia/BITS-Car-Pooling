'use client';

import { useReportWebVitals } from 'next/web-vitals';

/**
 * Ships LCP, INP, CLS and friends to /api/vitals.
 *
 * Fire-and-forget, once per metric per page load, with `keepalive` so a metric
 * measured during unload is not dropped.
 */
export function Vitals() {
  useReportWebVitals((metric) => {
    void fetch('/api/vitals', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        name: metric.name,
        value: metric.value,
        rating: 'rating' in metric ? metric.rating : undefined,
        path: window.location.pathname,
      }),
    }).catch(() => undefined);
  });

  return null;
}

'use client';

import { useEffect } from 'react';

/**
 * Catches what React's error boundary cannot: failed imports after a deploy,
 * promise rejections, and errors in event handlers.
 *
 * Reports at most once per message per page load, so a render loop cannot
 * flood the endpoint.
 */
export function ErrorReporter() {
  useEffect(() => {
    const sent = new Set<string>();

    const report = (message: string, stack: string | undefined, kind: string) => {
      if (sent.has(message)) return;
      sent.add(message);
      void fetch('/api/errors', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          message: message.slice(0, 300),
          stack: stack?.slice(0, 1200),
          path: window.location.pathname,
          kind,
        }),
      }).catch(() => undefined);
    };

    const onError = (event: ErrorEvent) => {
      report(event.message || 'Unknown error', event.error?.stack, 'error');
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      report(
        reason instanceof Error ? reason.message : String(reason ?? 'Unhandled rejection'),
        reason instanceof Error ? reason.stack : undefined,
        'rejection',
      );
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  return null;
}

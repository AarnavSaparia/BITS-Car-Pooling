'use client';

/**
 * Last-resort boundary: this one replaces the root layout, so it has to render
 * its own <html> and <body>. Keep it dependency-free — if the layout itself
 * failed, nothing else can be trusted.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#070A12',
          color: '#EDF1F7',
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
          padding: '24px',
        }}
      >
        <main style={{ maxWidth: 620 }}>
          <p
            style={{
              fontSize: 10,
              letterSpacing: '0.24em',
              textTransform: 'uppercase',
              color: 'rgba(255,138,138,0.85)',
              fontWeight: 600,
            }}
          >
            Error 500 · fatal
          </p>
          <h1
            style={{
              margin: '16px 0 0',
              fontSize: 'clamp(2rem, 6vw, 3rem)',
              lineHeight: 1.02,
              letterSpacing: '-0.03em',
            }}
          >
            The app could not start.
          </h1>
          <p style={{ marginTop: 16, color: 'rgba(237,241,247,0.55)', fontSize: 14, lineHeight: 1.6 }}>
            Something failed before the page could render. Reload once; if it persists, quote the
            reference below.
          </p>
          {error.digest ? (
            <p
              style={{
                marginTop: 18,
                display: 'inline-block',
                padding: '8px 12px',
                borderRadius: 12,
                border: '1px solid rgba(237,241,247,0.14)',
                background: 'rgba(0,0,0,0.3)',
                fontFamily: 'ui-monospace, monospace',
                fontSize: 11,
                color: 'rgba(237,241,247,0.5)',
              }}
            >
              ref {error.digest}
            </p>
          ) : null}
          <div style={{ marginTop: 28, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={reset}
              style={{
                border: 0,
                borderRadius: 16,
                background: '#5B8CFF',
                color: '#070A12',
                padding: '12px 20px',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reload the app
            </button>
            <a
              href="/"
              style={{
                borderRadius: 16,
                border: '1px solid rgba(237,241,247,0.14)',
                color: 'rgba(237,241,247,0.75)',
                padding: '12px 20px',
                fontSize: 13,
                textDecoration: 'none',
              }}
            >
              Back to the start
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}

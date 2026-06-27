'use client';

/**
 * app/global-error.tsx
 *
 * Last-resort error boundary that catches errors in the ROOT layout itself.
 * Because the root layout may have failed, this must render its own <html>/<body>.
 */

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: '4rem 1rem' }}>
        <h1 style={{ fontSize: '1.25rem', marginBottom: '.5rem' }}>Something went wrong</h1>
        <p style={{ color: '#6b7280', marginBottom: '1.25rem' }}>Please reload the app.</p>
        <button
          onClick={reset}
          style={{ background: '#059669', color: '#fff', border: 0, borderRadius: 10, padding: '.6rem 1.2rem', fontWeight: 600 }}
        >
          Reload
        </button>
      </body>
    </html>
  );
}

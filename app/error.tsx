'use client';

/**
 * app/error.tsx
 *
 * App-wide error boundary. If a page throws while rendering, Next shows this
 * instead of a blank/broken screen. It offers a "Try again" button (re-renders
 * the segment) and a link home — a friendly recovery rather than a crash.
 */

import Link from 'next/link';
import { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // Log the error so it shows up in the server/browser console for debugging.
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <div className="mb-3 text-4xl">😕</div>
      <h1 className="mb-1 text-lg font-bold">Something went wrong</h1>
      <p className="mb-5 text-sm text-gray-500">An unexpected error occurred. Please try again.</p>
      <div className="flex gap-3">
        <button onClick={reset} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
          Try again
        </button>
        <Link href="/" className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold">
          Go home
        </Link>
      </div>
    </main>
  );
}

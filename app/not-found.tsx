/**
 * app/not-found.tsx
 *
 * The 404 page, shown for unknown routes and whenever code calls notFound()
 * (e.g. an order id that isn't the user's). Keeps the brand and offers a way back.
 */

import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <div className="mb-3 text-4xl">🔍</div>
      <h1 className="mb-1 text-lg font-bold">Page not found</h1>
      <p className="mb-5 text-sm text-gray-500">The page you’re looking for doesn’t exist.</p>
      <Link href="/" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
        Back to store
      </Link>
    </main>
  );
}

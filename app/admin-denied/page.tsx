/**
 * app/admin-denied/page.tsx
 *
 * Shown to a logged-in user who is NOT on the admin allowlist (assertAdminAccess
 * redirects here). It lives OUTSIDE the /admin segment so the admin layout/guard
 * doesn't wrap it. The wording adapts to whether any admin is configured yet, so
 * it doubles as a first-setup hint for the owner.
 */

import Link from 'next/link';
import { isAdminConfigured } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export default function AdminDeniedPage() {
  const configured = isAdminConfigured();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <div className="mb-3 text-4xl">🔒</div>
      <h1 className="mb-1 text-lg font-bold">Admin access denied</h1>
      {configured ? (
        <p className="mb-5 max-w-sm text-sm text-gray-500">
          This account isn’t an admin. Ask the owner to add your number or email to
          the admin allowlist.
        </p>
      ) : (
        <p className="mb-5 max-w-sm text-sm text-gray-500">
          No admins are configured yet. Set{' '}
          <code className="rounded bg-gray-200 px-1">ADMIN_PHONES</code> (or{' '}
          <code className="rounded bg-gray-200 px-1">ADMIN_EMAILS</code>) in the
          environment, then log in with that account.
        </p>
      )}
      <div className="flex gap-3">
        <Link href="/" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
          Back to store
        </Link>
        <a href="/api/auth/logout" className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold">
          Switch account
        </a>
      </div>
    </main>
  );
}

/**
 * app/admin/layout.tsx
 *
 * Shared chrome for the admin screens: header + nav + logout. The actual ACCESS
 * CONTROL is enforced two ways that don't rely on this layout:
 *   - middleware.ts redirects anonymous visitors away from /admin (edge), and
 *   - every admin page calls assertAdminAccess() first (so non-admins are
 *     redirected before any data loads — a layout can't stop a page rendering).
 * So by the time this chrome renders, the visitor is a confirmed admin.
 */

import Link from 'next/link';
import { assertAdminAccess } from '@/lib/admin';

export const dynamic = 'force-dynamic';

// The nav links, defined once as data so the markup stays a simple loop.
const NAV_LINKS = [
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/coupons', label: 'Coupons' },
  { href: '/admin/settings', label: 'Settings' },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Guard the chrome too, so admin nav doesn't even render for non-admins. The
  // pages also guard themselves (a layout alone can't stop a page rendering).
  await assertAdminAccess();

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Admin top bar */}
      <header className="bg-gray-900 text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/admin" className="text-lg font-bold">
            ApnaDukan · Admin
          </Link>
          <div className="flex items-center gap-3 text-sm text-gray-300">
            <Link href="/" className="hover:text-white">
              View store ↗
            </Link>
            {/* Logout clears the session via the route handler. */}
            <a href="/api/auth/logout" className="hover:text-white">
              Logout
            </a>
          </div>
        </div>

        {/* Section nav */}
        <nav className="mx-auto flex max-w-3xl gap-1 px-2 pb-2">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-gray-200 hover:bg-gray-700"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </header>

      {/* Each admin page renders here (only for confirmed admins). */}
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}

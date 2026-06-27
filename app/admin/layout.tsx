/**
 * app/admin/layout.tsx
 *
 * Shared shell for every admin screen: a header and a simple nav bar linking to
 * Products, Categories, and Settings. Wrapping all /admin/* pages keeps the
 * navigation in one place (no copy-paste per page).
 *
 * NOTE: the admin panel is NOT yet protected by a login — that comes in the Auth
 * phase. Until then, don't expose this deployment publicly.
 */

import Link from 'next/link';

// The nav links, defined once as data so the markup stays a simple loop.
const NAV_LINKS = [
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/coupons', label: 'Coupons' },
  { href: '/admin/settings', label: 'Settings' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-100">
      {/* Admin top bar */}
      <header className="bg-gray-900 text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/admin" className="text-lg font-bold">
            ApnaDukan · Admin
          </Link>
          {/* Link back to the live storefront for a quick preview. */}
          <Link href="/" className="text-sm text-gray-300 hover:text-white">
            View store ↗
          </Link>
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

      {/* Each admin page renders here. */}
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}

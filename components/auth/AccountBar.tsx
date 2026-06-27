/**
 * components/auth/AccountBar.tsx
 *
 * A thin strip at the very top of the storefront showing login state. It's a
 * server component, so it can read the session directly: it greets a logged-in
 * customer (with a Logout link) or offers a Login link to everyone else.
 */

import Link from 'next/link';
import { getCurrentUser } from '@/lib/session';
import { isAdminUser } from '@/lib/admin';

export default async function AccountBar() {
  const user = await getCurrentUser();

  // A friendly label: prefer name, fall back to phone, then a generic greeting.
  const greeting = user ? user.name || user.phone || 'there' : null;
  // Show an Admin shortcut only to allowlisted admins.
  const showAdmin = isAdminUser(user);

  return (
    <div className="bg-gray-900 text-white">
      <div className="mx-auto flex max-w-md items-center justify-between px-4 py-1 text-xs">
        {user ? (
          <>
            <span>Hi, {greeting}</span>
            <span className="flex items-center gap-3">
              {/* Admins get a shortcut into the panel. */}
              {showAdmin && (
                <Link href="/admin" className="font-medium text-emerald-300 hover:text-emerald-200">
                  Admin
                </Link>
              )}
              {/* Quick link to the customer's order history. */}
              <Link href="/orders" className="font-medium text-gray-300 hover:text-white">
                My orders
              </Link>
              {/* Logout hits the route handler which clears the session. */}
              <a href="/api/auth/logout" className="font-medium text-gray-300 hover:text-white">
                Logout
              </a>
            </span>
          </>
        ) : (
          <>
            <span className="text-gray-300">Welcome</span>
            <Link href="/login" className="font-medium text-emerald-300 hover:text-emerald-200">
              Login
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

'use client';

/**
 * components/cart/CartButton.tsx
 *
 * A floating "View cart" bar pinned to the bottom of the screen while the
 * customer browses. It shows how many items are in the cart and links to /cart.
 *
 * It hides itself when the cart is empty, and on pages where it would be in the
 * way (the cart, checkout, order, and admin screens). It shows a COUNT only —
 * the price is intentionally left to the server-rendered cart/checkout pages,
 * since the client never computes money.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from './CartProvider';

// Route prefixes where the floating bar should NOT appear.
const HIDDEN_ON = ['/cart', '/checkout', '/order', '/admin'];

export default function CartButton() {
  const { count, ready } = useCart();
  const pathname = usePathname();

  // Don't render until the cart has hydrated, when it's empty, or on hidden routes.
  const onHiddenRoute = HIDDEN_ON.some((p) => pathname?.startsWith(p));
  if (!ready || count === 0 || onHiddenRoute) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md p-3">
      <Link
        href="/cart"
        className="flex items-center justify-between rounded-xl bg-emerald-600 px-4 py-3 text-white shadow-lg active:bg-emerald-700"
      >
        <span className="text-sm font-semibold">
          {count} item{count > 1 ? 's' : ''} in cart
        </span>
        <span className="text-sm font-bold">View cart →</span>
      </Link>
    </div>
  );
}

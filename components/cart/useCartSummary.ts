'use client';

/**
 * components/cart/useCartSummary.ts
 *
 * A small hook shared by the cart and checkout screens. It takes the local cart
 * (ids + quantities) and asks the SERVER to price it (priceCartAction), so the
 * displayed money always comes from the database, never the client.
 *
 * It also syncs the local cart back to the server's canonical result — clamping
 * quantities to stock and dropping unavailable items — so what's saved in the
 * browser can never drift into an impossible state.
 */

import { useEffect, useRef, useState } from 'react';
import { useCart } from './CartProvider';
import { priceCartAction } from '@/app/cart/actions';
import type { CartItem, CartSummary } from '@/lib/cart';

// Are two carts identical (same products, same quantities)? Used to avoid an
// update loop when the server result already matches what we have.
function sameItems(a: CartItem[], b: CartItem[]): boolean {
  if (a.length !== b.length) return false;
  const map = new Map(a.map((i) => [i.productId, i.qty]));
  return b.every((i) => map.get(i.productId) === i.qty);
}

export function useCartSummary(): { summary: CartSummary | null; loading: boolean } {
  const { items, ready, replaceItems, couponCode } = useCart();
  const [summary, setSummary] = useState<CartSummary | null>(null);
  const [loading, setLoading] = useState(true);

  // Tracks the latest request so a slow earlier response can't overwrite a newer one.
  const requestId = useRef(0);

  useEffect(() => {
    if (!ready) return; // wait until the cart has loaded from localStorage
    const id = ++requestId.current;
    setLoading(true);

    // Pass the applied coupon so the server returns the discounted total.
    priceCartAction(items, couponCode)
      .then((result) => {
        if (id !== requestId.current) return; // a newer request has superseded us
        setSummary(result);
        setLoading(false);

        // Keep localStorage honest: mirror the server's clamped/cleaned cart.
        const canonical: CartItem[] = result.lines.map((l) => ({
          productId: l.productId,
          qty: l.qty,
        }));
        if (!sameItems(canonical, items)) replaceItems(canonical);
      })
      .catch(() => {
        if (id === requestId.current) setLoading(false);
      });
  }, [items, ready, replaceItems, couponCode]);

  return { summary, loading };
}

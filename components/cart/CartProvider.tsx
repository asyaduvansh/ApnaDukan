'use client';

/**
 * components/cart/CartProvider.tsx
 *
 * The client-side cart. It holds ONLY product ids + quantities — never prices —
 * and saves them to localStorage so the cart survives page reloads and return
 * visits. Prices and totals are always computed on the server (lib/cart.ts);
 * this context is just "what did the customer pick and how many".
 *
 * Wrap the app in <CartProvider> (done in app/layout.tsx); any client component
 * can then read/modify the cart via the useCart() hook.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { CartItem } from '@/lib/cart';

// The shape of everything the cart exposes to the rest of the app.
interface CartContextValue {
  items: CartItem[];
  add: (productId: number) => void; // add one (or +1 if already in cart)
  setQty: (productId: number, qty: number) => void; // set exact qty (0 removes)
  remove: (productId: number) => void;
  replaceItems: (items: CartItem[]) => void; // overwrite the whole cart
  clear: () => void;
  getQty: (productId: number) => number;
  count: number; // total quantity across all items (for the cart badge)
  ready: boolean; // true once we've loaded from localStorage (avoids flicker)
  // The coupon code the customer has applied (validated on the server when the
  // cart is priced). Just a string we remember; the discount is never computed here.
  couponCode: string;
  setCouponCode: (code: string) => void;
}

// Where the cart + coupon are stored in the browser.
const STORAGE_KEY = 'apnadukan_cart';
const COUPON_KEY = 'apnadukan_coupon';

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [couponCode, setCouponCodeState] = useState('');
  const [ready, setReady] = useState(false);

  // On first mount (client only), load any saved cart + coupon from localStorage.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setItems(JSON.parse(saved));
      setCouponCodeState(localStorage.getItem(COUPON_KEY) ?? '');
    } catch {
      // Corrupt/blocked storage — just start with an empty cart.
    }
    setReady(true);
  }, []);

  // Whenever the cart changes (after the initial load), persist it.
  useEffect(() => {
    if (!ready) return; // don't overwrite storage before we've read it
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage write failures (e.g. private mode quota).
    }
  }, [items, ready]);

  // Persist the applied coupon code too, so it survives reloads.
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(COUPON_KEY, couponCode);
    } catch {
      /* ignore */
    }
  }, [couponCode, ready]);

  // Set/replace the applied coupon code (uppercased for consistency).
  const setCouponCode = useCallback((code: string) => setCouponCodeState(code.trim().toUpperCase()), []);

  // Add one unit of a product (or increment if it's already in the cart).
  const add = useCallback((productId: number) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === productId ? { ...i, qty: i.qty + 1 } : i,
        );
      }
      return [...prev, { productId, qty: 1 }];
    });
  }, []);

  // Set an exact quantity; a quantity of 0 (or less) removes the line entirely.
  const setQty = useCallback((productId: number, qty: number) => {
    setItems((prev) => {
      if (qty <= 0) return prev.filter((i) => i.productId !== productId);
      const exists = prev.some((i) => i.productId === productId);
      if (!exists) return [...prev, { productId, qty }];
      return prev.map((i) => (i.productId === productId ? { ...i, qty } : i));
    });
  }, []);

  // Remove a product from the cart.
  const remove = useCallback((productId: number) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  // Replace the entire cart at once. The cart page uses this to sync to the
  // server's canonical view (quantities clamped to stock, unavailable items
  // dropped) so localStorage never holds an impossible cart.
  const replaceItems = useCallback((next: CartItem[]) => setItems(next), []);

  // Empty the whole cart AND any applied coupon (used after a successful order).
  const clear = useCallback(() => {
    setItems([]);
    setCouponCodeState('');
  }, []);

  // Look up the current quantity of one product (0 if not in cart).
  const getQty = useCallback(
    (productId: number) => items.find((i) => i.productId === productId)?.qty ?? 0,
    [items],
  );

  // Total number of units in the cart, for the floating cart badge.
  const count = useMemo(() => items.reduce((sum, i) => sum + i.qty, 0), [items]);

  const value: CartContextValue = {
    items,
    add,
    setQty,
    remove,
    replaceItems,
    clear,
    getQty,
    count,
    ready,
    couponCode,
    setCouponCode,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// Hook every cart-aware component uses. Throws if used outside the provider so
// mistakes are caught immediately during development.
export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>.');
  return ctx;
}

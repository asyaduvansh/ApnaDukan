'use client';

/**
 * components/orders/ReorderButton.tsx
 *
 * One-tap "Reorder": asks the server for the items of a past order (the same
 * products + quantities), merges them into the cart, and goes to the cart. The
 * cart then re-prices everything fresh on the server, so current prices/stock
 * apply — we only reuse the product choices, never the old prices.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/components/cart/CartProvider';
import { getReorderItemsAction } from '@/app/cart/actions';

export default function ReorderButton({ orderId }: { orderId: number }) {
  const router = useRouter();
  const { setQty } = useCart();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleReorder() {
    setBusy(true);
    setError(null);
    const result = await getReorderItemsAction(orderId);
    if (!result.ok || !result.items) {
      setError(result.error ?? 'Could not reorder.');
      setBusy(false);
      return;
    }
    // Set each product's quantity in the cart, then head to the cart.
    for (const item of result.items) setQty(item.productId, item.qty);
    router.push('/cart');
  }

  return (
    <div>
      <button
        onClick={handleReorder}
        disabled={busy}
        className="rounded-lg border border-emerald-600 px-3 py-1.5 text-xs font-semibold text-emerald-700 disabled:opacity-50"
      >
        {busy ? 'Adding…' : '↻ Reorder'}
      </button>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

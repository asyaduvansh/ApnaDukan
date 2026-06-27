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
import { useToast } from '@/components/ui/ToastProvider';
import { getReorderItemsAction } from '@/app/cart/actions';

export default function ReorderButton({ orderId }: { orderId: number }) {
  const router = useRouter();
  const { setQty } = useCart();
  const { push } = useToast();
  const [busy, setBusy] = useState(false);

  async function handleReorder() {
    setBusy(true);
    const result = await getReorderItemsAction(orderId);
    if (!result.ok || !result.items) {
      // Surface the failure as an error toast.
      push(result.error ?? 'Could not reorder.', 'error');
      setBusy(false);
      return;
    }
    // Set each product's quantity in the cart, then head to the cart.
    for (const item of result.items) setQty(item.productId, item.qty);
    push('Items added — review your cart', 'success');
    router.push('/cart');
  }

  return (
    <button
      onClick={handleReorder}
      disabled={busy}
      className="rounded-lg border border-emerald-600 px-3 py-1.5 text-xs font-semibold text-emerald-700 disabled:opacity-50"
    >
      {busy ? 'Adding…' : '↻ Reorder'}
    </button>
  );
}

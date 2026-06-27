'use client';

/**
 * components/checkout/Checkout.tsx
 *
 * The interactive checkout: pick (or add) a delivery address, choose a payment
 * method (Cash on Delivery for now), and place the order.
 *
 * Money is shown from the SERVER-priced summary (useCartSummary). Placing the
 * order calls placeOrderAction, which re-prices and writes everything on the
 * server — this component never sends a price. On success we clear the cart and
 * go to the order-success page.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCart } from '@/components/cart/CartProvider';
import { useCartSummary } from '@/components/cart/useCartSummary';
import { createAddressAction, placeOrderAction } from '@/app/cart/actions';
import { formatMoney } from '@/lib/format';
import type { Address } from '@/lib/addresses';

// Payment options. Only COD is enabled now; the rest are shown as "coming soon"
// so the customer can see what's planned without it being selectable.
const PAYMENT_METHODS = [
  { id: 'cod', label: 'Cash on Delivery', enabled: true },
  { id: 'upi', label: 'UPI (coming soon)', enabled: false },
  { id: 'card', label: 'Card (coming soon)', enabled: false },
];

export default function Checkout({ addresses }: { addresses: Address[] }) {
  const router = useRouter();
  const { items, clear } = useCart();
  const { summary, loading } = useCartSummary();

  // Pre-select the default address (or the first one) if any exist.
  const defaultAddressId = addresses.find((a) => a.is_default)?.id ?? addresses[0]?.id ?? null;
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(defaultAddressId);

  // Show the "add address" form automatically when there are none saved.
  const [showAddressForm, setShowAddressForm] = useState(addresses.length === 0);

  // Order-placing state.
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Loading / empty-cart guards.
  if (loading && !summary) {
    return <Centered>Loading…</Centered>;
  }
  if (!summary || summary.lines.length === 0) {
    return (
      <Centered>
        <p className="mb-4 text-gray-500">Your cart is empty.</p>
        <Link href="/" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
          Start shopping
        </Link>
      </Centered>
    );
  }

  const { currencySymbol } = summary;

  // Place the order: hand the cart ids + chosen address to the server action.
  async function handlePlaceOrder() {
    setError(null);

    if (selectedAddressId === null) {
      setError('Please select or add a delivery address.');
      return;
    }

    setPlacing(true);
    const result = await placeOrderAction(items, selectedAddressId, 'cod');

    if (result.ok && result.orderId) {
      // Success: empty the cart and show the confirmation page.
      clear();
      router.push(`/order/${result.orderId}`);
    } else {
      // Show the server's message (e.g. min-order, out-of-stock, closed store).
      setError(result.error ?? 'Could not place the order.');
      setPlacing(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-md bg-gray-50 pb-40">
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b bg-white px-4 py-3">
        <Link href="/cart" aria-label="Back to cart" className="text-lg">
          ←
        </Link>
        <h1 className="text-base font-bold">Checkout</h1>
      </header>

      {/* --- Delivery address --- */}
      <section className="mt-2 bg-white px-4 py-3">
        <h2 className="mb-2 text-sm font-semibold">Delivery address</h2>

        {/* Saved addresses as selectable radio cards. */}
        <div className="space-y-2">
          {addresses.map((addr) => (
            <label
              key={addr.id}
              className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${
                selectedAddressId === addr.id
                  ? 'border-emerald-500 bg-emerald-50'
                  : 'border-gray-200'
              }`}
            >
              <input
                type="radio"
                name="address"
                checked={selectedAddressId === addr.id}
                onChange={() => setSelectedAddressId(addr.id)}
                className="mt-1"
              />
              <span className="text-sm">
                {addr.label && <span className="font-semibold">{addr.label} · </span>}
                {addr.address_text}
                {addr.is_default && (
                  <span className="ml-1 text-xs text-emerald-600">(default)</span>
                )}
              </span>
            </label>
          ))}
        </div>

        {/* Toggle / show the add-address form. After saving, the server action
            refreshes this route so the new address appears in the list above. */}
        {showAddressForm ? (
          <form action={createAddressAction} className="mt-3 space-y-2 rounded-lg border border-gray-200 p-3">
            <input
              name="label"
              placeholder="Label (e.g. Home, Office)"
              className={inputClass}
            />
            <textarea
              name="address_text"
              required
              rows={2}
              placeholder="Full address with landmark"
              className={inputClass}
            />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="is_default" className="h-4 w-4" />
              Make this my default address
            </label>
            <div className="flex gap-2">
              <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
                Save address
              </button>
              {addresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAddressForm(false)}
                  className="rounded-lg border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
              )}
            </div>
            {/* lat/lng are captured later (Phase 5, Ola Maps) for the geofence. */}
          </form>
        ) : (
          <button
            onClick={() => setShowAddressForm(true)}
            className="mt-3 text-sm font-medium text-emerald-600"
          >
            + Add a new address
          </button>
        )}
      </section>

      {/* --- Payment method --- */}
      <section className="mt-2 bg-white px-4 py-3">
        <h2 className="mb-2 text-sm font-semibold">Payment</h2>
        <div className="space-y-2">
          {PAYMENT_METHODS.map((m) => (
            <label
              key={m.id}
              className={`flex items-center gap-3 rounded-lg border p-3 ${
                m.enabled ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'
              }`}
            >
              {/* COD is the only enabled, pre-checked option for now. */}
              <input
                type="radio"
                name="payment"
                defaultChecked={m.id === 'cod'}
                disabled={!m.enabled}
              />
              <span className="text-sm">{m.label}</span>
            </label>
          ))}
        </div>
      </section>

      {/* --- Bill summary (server-priced) --- */}
      <section className="mt-2 bg-white px-4 py-3 text-sm">
        <h2 className="mb-2 font-semibold">Bill details</h2>
        <Row label="Item total" value={formatMoney(currencySymbol, summary.subtotal)} />
        <Row
          label="Delivery charge"
          value={summary.deliveryCharge === 0 ? 'FREE' : formatMoney(currencySymbol, summary.deliveryCharge)}
        />
        <div className="mt-2 flex justify-between border-t pt-2 text-base font-bold">
          <span>To pay</span>
          <span>{formatMoney(currencySymbol, summary.total)}</span>
        </div>
      </section>

      {/* --- Place order (fixed bottom bar) --- */}
      <div className="fixed inset-x-0 bottom-0 mx-auto max-w-md border-t bg-white p-3">
        {error && (
          <p className="mb-2 text-center text-xs font-medium text-red-600">{error}</p>
        )}
        <button
          onClick={handlePlaceOrder}
          disabled={placing || selectedAddressId === null}
          className="flex w-full items-center justify-between rounded-xl bg-emerald-600 px-4 py-3 text-white disabled:opacity-50"
        >
          <span className="text-sm font-bold">{formatMoney(currencySymbol, summary.total)}</span>
          <span className="text-sm font-bold">
            {placing ? 'Placing order…' : 'Place order (COD)'}
          </span>
        </button>
      </div>
    </main>
  );
}

const inputClass =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-emerald-500';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-0.5">
      <span className="text-gray-500">{label}</span>
      <span>{value}</span>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      {children}
    </main>
  );
}

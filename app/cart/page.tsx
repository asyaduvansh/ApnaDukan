'use client';

/**
 * app/cart/page.tsx
 *
 * The cart screen. It shows the customer's items with quantity controls, the
 * live free-delivery nudge, and the bill — all PRICED BY THE SERVER via
 * useCartSummary (the client never computes money).
 *
 * Quantity/remove actions update the local cart; the hook then re-prices on the
 * server and the bill updates. "Proceed to checkout" is blocked until the
 * minimum order value (from settings) is met.
 */

import Link from 'next/link';
import { useCart } from '@/components/cart/CartProvider';
import { useCartSummary } from '@/components/cart/useCartSummary';
import { formatMoney } from '@/lib/format';

export default function CartPage() {
  const { add, setQty, remove, couponCode, setCouponCode } = useCart();
  const { summary, loading } = useCartSummary();

  // First load, before the server has priced anything.
  if (loading && !summary) {
    return <CenteredMessage>Loading your cart…</CenteredMessage>;
  }

  // Empty cart (nothing added, or everything became unavailable).
  if (!summary || summary.lines.length === 0) {
    return (
      <CenteredMessage>
        <p className="mb-4 text-gray-500">Your cart is empty.</p>
        <Link href="/" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
          Start shopping
        </Link>
      </CenteredMessage>
    );
  }

  const { currencySymbol } = summary;

  return (
    <main className="mx-auto min-h-screen max-w-md bg-gray-50 pb-40">
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b bg-white px-4 py-3">
        <Link href="/" aria-label="Back to store" className="text-lg">
          ←
        </Link>
        <h1 className="text-base font-bold">Your cart</h1>
      </header>

      {/* Free-delivery nudge, computed from the threshold (settings). */}
      <FreeDeliveryNudge
        amountForFreeDelivery={summary.amountForFreeDelivery}
        freeDeliveryUnlocked={summary.freeDeliveryUnlocked}
        currencySymbol={currencySymbol}
      />

      {/* Line items */}
      <ul className="divide-y bg-white">
        {summary.lines.map((line) => (
          <li key={line.productId} className="flex items-center gap-3 px-4 py-3">
            {/* Thumbnail */}
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-50">
              {line.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={line.imageUrl} alt={line.name} className="h-full w-full object-contain" />
              ) : (
                <span className="text-xl">🛒</span>
              )}
            </div>

            {/* Name + unit price */}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{line.name}</p>
              <p className="text-xs text-gray-500">
                {line.unit ? `${line.unit} · ` : ''}
                {formatMoney(currencySymbol, line.price)} each
              </p>
              <button
                onClick={() => remove(line.productId)}
                className="mt-1 text-xs font-medium text-red-500"
              >
                Remove
              </button>
            </div>

            {/* Quantity stepper (capped at stock) + line total */}
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-2 rounded-lg bg-emerald-600 text-white">
                <button
                  aria-label="Decrease quantity"
                  onClick={() => setQty(line.productId, line.qty - 1)}
                  className="px-2.5 py-1 text-sm font-bold active:bg-emerald-700"
                >
                  −
                </button>
                <span className="text-sm font-bold">{line.qty}</span>
                <button
                  aria-label="Increase quantity"
                  disabled={line.qty >= line.stock}
                  onClick={() => add(line.productId)}
                  className="px-2.5 py-1 text-sm font-bold active:bg-emerald-700 disabled:opacity-40"
                >
                  +
                </button>
              </div>
              <span className="text-sm font-semibold">
                {formatMoney(currencySymbol, line.lineTotal)}
              </span>
            </div>
          </li>
        ))}
      </ul>

      {/* Coupon box — apply or remove a discount code (validated on the server). */}
      <section className="mt-2 bg-white px-4 py-3">
        <h2 className="mb-2 text-sm font-semibold">Coupon</h2>
        {summary.couponCode ? (
          // A valid coupon is applied → show it with a remove button.
          <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-sm">
            <span className="font-medium text-emerald-700">
              “{summary.couponCode}” applied · −{formatMoney(currencySymbol, summary.discount)}
            </span>
            <button onClick={() => setCouponCode('')} className="text-xs font-medium text-red-500">
              Remove
            </button>
          </div>
        ) : (
          <div>
            <div className="flex gap-2">
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Enter coupon code"
                className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm uppercase outline-none focus:border-emerald-500"
              />
            </div>
            {/* If a code is typed but invalid, the server tells us why. */}
            {summary.couponError && couponCode && (
              <p className="mt-1 text-xs text-red-600">{summary.couponError}</p>
            )}
          </div>
        )}
      </section>

      {/* Bill details */}
      <section className="mt-2 bg-white px-4 py-3 text-sm">
        <h2 className="mb-2 font-semibold">Bill details</h2>
        <Row label="Item total" value={formatMoney(currencySymbol, summary.subtotal)} />
        <Row
          label="Delivery charge"
          value={
            summary.deliveryCharge === 0
              ? 'FREE'
              : formatMoney(currencySymbol, summary.deliveryCharge)
          }
          highlight={summary.deliveryCharge === 0}
        />
        {/* Coupon discount line, only when one is applied. */}
        {summary.discount > 0 && (
          <Row
            label={`Coupon discount${summary.couponCode ? ` (${summary.couponCode})` : ''}`}
            value={`- ${formatMoney(currencySymbol, summary.discount)}`}
            highlight
          />
        )}
        <div className="mt-2 flex justify-between border-t pt-2 text-base font-bold">
          <span>To pay</span>
          <span>{formatMoney(currencySymbol, summary.total)}</span>
        </div>
      </section>

      {/* Minimum-order gate + checkout button, fixed to the bottom. */}
      <div className="fixed inset-x-0 bottom-0 mx-auto max-w-md border-t bg-white p-3">
        {!summary.meetsMinOrder && (
          <p className="mb-2 text-center text-xs font-medium text-red-600">
            Minimum order is {formatMoney(currencySymbol, summary.minOrderValue)} — add{' '}
            {formatMoney(currencySymbol, summary.minOrderValue - summary.subtotal)} more.
          </p>
        )}
        {summary.meetsMinOrder ? (
          <Link
            href="/checkout"
            className="flex items-center justify-between rounded-xl bg-emerald-600 px-4 py-3 text-white"
          >
            <span className="text-sm font-bold">{formatMoney(currencySymbol, summary.total)}</span>
            <span className="text-sm font-bold">Proceed to checkout →</span>
          </Link>
        ) : (
          <button
            disabled
            className="w-full rounded-xl bg-gray-300 px-4 py-3 text-sm font-bold text-white"
          >
            Add more to continue
          </button>
        )}
      </div>
    </main>
  );
}

// The "Add ₹X more for FREE delivery" strip (and the success state once reached).
function FreeDeliveryNudge({
  amountForFreeDelivery,
  freeDeliveryUnlocked,
  currencySymbol,
}: {
  amountForFreeDelivery: number;
  freeDeliveryUnlocked: boolean;
  currencySymbol: string;
}) {
  if (freeDeliveryUnlocked) {
    return (
      <p className="bg-emerald-50 px-4 py-2 text-center text-xs font-medium text-emerald-700">
        🎉 You’ve unlocked FREE delivery!
      </p>
    );
  }
  if (amountForFreeDelivery > 0) {
    return (
      <p className="bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800">
        Add {formatMoney(currencySymbol, amountForFreeDelivery)} more for FREE delivery
      </p>
    );
  }
  return null;
}

// Small label/value row used in the bill section.
function Row({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex justify-between py-0.5">
      <span className="text-gray-500">{label}</span>
      <span className={highlight ? 'font-semibold text-emerald-600' : ''}>{value}</span>
    </div>
  );
}

// Centered full-height wrapper for the loading/empty states.
function CenteredMessage({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      {children}
    </main>
  );
}

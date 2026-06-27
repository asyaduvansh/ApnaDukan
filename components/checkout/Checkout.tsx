'use client';

/**
 * components/checkout/Checkout.tsx
 *
 * The interactive checkout. Pick (or add) a delivery address, choose how to pay
 * (Cash on Delivery, or Razorpay when configured), and place the order.
 *
 * Money is always the SERVER-priced summary. Two new guards in this phase:
 *   - GEOFENCE: each address is pre-checked on the server; an out-of-range
 *     address is clearly flagged and blocks ordering.
 *   - PAYMENT: for Razorpay we open the hosted popup, then send the result to
 *     verifyPaymentAction, which confirms the order ONLY after the server
 *     verifies the signature.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCart } from '@/components/cart/CartProvider';
import { useCartSummary } from '@/components/cart/useCartSummary';
import { useToast } from '@/components/ui/ToastProvider';
import { createAddressAction, placeOrderAction, verifyPaymentAction } from '@/app/cart/actions';
import { formatMoney } from '@/lib/format';
import type { Address } from '@/lib/addresses';
import type { DeliveryArea } from '@/lib/geo';

// An address plus the server's geofence verdict for it.
export type AddressWithArea = Address & DeliveryArea;

// Razorpay's browser SDK attaches itself to window; we type it loosely (external).
declare global {
  interface Window {
    Razorpay?: new (options: unknown) => { open: () => void };
  }
}

// Load the Razorpay checkout script once, resolving when it's ready to use.
function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Checkout({
  addresses,
  razorpayEnabled,
  geocodingEnabled,
}: {
  addresses: AddressWithArea[];
  razorpayEnabled: boolean;
  geocodingEnabled: boolean;
}) {
  const router = useRouter();
  const { items, clear, couponCode } = useCart();
  const { summary, loading } = useCartSummary();
  const { push } = useToast();

  // Pre-select the default (or first) address.
  const defaultAddressId = addresses.find((a) => a.is_default)?.id ?? addresses[0]?.id ?? null;
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(defaultAddressId);

  // Payment method ('cod' always available; 'razorpay' only when configured).
  const [method, setMethod] = useState<'cod' | 'razorpay'>('cod');

  // Add-address form: precise coordinates captured from the browser.
  const [showAddressForm, setShowAddressForm] = useState(addresses.length === 0);
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  // Order-placing state.
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Loading / empty-cart guards.
  if (loading && !summary) return <Centered>Loading…</Centered>;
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
  const selected = addresses.find((a) => a.id === selectedAddressId) ?? null;
  const selectedServiceable = selected ? selected.serviceable : false;

  // Ask the browser for the user's exact location (no API key needed).
  function useMyLocation() {
    if (!navigator.geolocation) {
      setGeoStatus('Location not supported on this device.');
      return;
    }
    setGeoStatus('Getting your location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoStatus('Location captured ✓');
      },
      () => setGeoStatus('Could not get location. Please allow location access.'),
    );
  }

  // Place the order. Branches on the result: COD finishes immediately, Razorpay
  // opens the payment popup and confirms only after server verification.
  async function handlePlaceOrder() {
    setError(null);
    if (selectedAddressId === null) {
      setError('Please select or add a delivery address.');
      return;
    }

    setPlacing(true);
    // Pass the coupon so the server applies (and re-validates) the same discount.
    const result = await placeOrderAction(items, selectedAddressId, method, couponCode);

    // Session expired / not logged in → go log in, then return to checkout.
    if (!result.ok && result.needsLogin) {
      router.push('/login?next=/checkout');
      return;
    }
    if (!result.ok) {
      setError(result.error);
      push(result.error, 'error'); // also surface as a toast
      setPlacing(false);
      return;
    }

    // COD: order is already placed.
    if (result.mode === 'cod') {
      clear();
      router.push(`/order/${result.orderId}`);
      return;
    }

    // Razorpay: open the popup, then verify on the server in the handler.
    const ready = await loadRazorpayScript();
    if (!ready || !window.Razorpay) {
      setError('Could not load the payment screen. Please try again.');
      setPlacing(false);
      return;
    }
    const rp = result.razorpay;
    const checkout = new window.Razorpay({
      key: rp.keyId,
      order_id: rp.orderId,
      amount: rp.amountPaise,
      currency: rp.currency,
      name: rp.name,
      prefill: rp.prefill,
      // Called by Razorpay after a successful payment with the signed result.
      handler: async (resp: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
      }) => {
        const verified = await verifyPaymentAction(
          result.orderId,
          resp.razorpay_payment_id,
          resp.razorpay_order_id,
          resp.razorpay_signature,
        );
        if (verified.ok) {
          clear();
          router.push(`/order/${result.orderId}`);
        } else {
          setError(verified.error ?? 'Payment could not be verified.');
          setPlacing(false);
        }
      },
      modal: { ondismiss: () => setPlacing(false) },
    } as unknown);
    checkout.open();
  }

  return (
    <main className="mx-auto min-h-screen max-w-md bg-gray-50 pb-40">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b bg-white px-4 py-3">
        <Link href="/cart" aria-label="Back to cart" className="text-lg">←</Link>
        <h1 className="text-base font-bold">Checkout</h1>
      </header>

      {/* --- Delivery address (with geofence verdict) --- */}
      <section className="mt-2 bg-white px-4 py-3">
        <h2 className="mb-2 text-sm font-semibold">Delivery address</h2>

        <div className="space-y-2">
          {addresses.map((addr) => (
            <label
              key={addr.id}
              className={`flex gap-3 rounded-lg border p-3 ${
                selectedAddressId === addr.id ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200'
              } ${addr.serviceable ? 'cursor-pointer' : 'opacity-80'}`}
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
                {addr.is_default && <span className="ml-1 text-xs text-emerald-600">(default)</span>}
                {/* Per-address geofence note. */}
                {!addr.serviceable && (
                  <span className="mt-0.5 block text-xs font-medium text-red-600">
                    {addr.reason === 'no_address_location'
                      ? '⚠ Needs a precise location (edit & use “Use my location”).'
                      : "✖ Outside our delivery area."}
                  </span>
                )}
                {addr.serviceable && addr.distanceKm !== null && (
                  <span className="mt-0.5 block text-xs text-gray-400">
                    ~{addr.distanceKm.toFixed(1)} km away · within {addr.radiusKm} km
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>

        {/* Add-address form with "Use my location" for exact coordinates. */}
        {showAddressForm ? (
          <form action={createAddressAction} className="mt-3 space-y-2 rounded-lg border border-gray-200 p-3">
            <input name="label" placeholder="Label (e.g. Home, Office)" className={inputClass} />
            <textarea name="address_text" required rows={2} placeholder="Full address with landmark" className={inputClass} />

            {/* Captured coordinates travel with the form as hidden fields. */}
            <input type="hidden" name="lat" value={geo?.lat ?? ''} readOnly />
            <input type="hidden" name="lng" value={geo?.lng ?? ''} readOnly />

            <div className="flex items-center gap-2">
              <button type="button" onClick={useMyLocation} className="rounded-lg border px-3 py-1.5 text-xs font-medium">
                📍 Use my location
              </button>
              {geoStatus && <span className="text-xs text-gray-500">{geoStatus}</span>}
            </div>
            {!geocodingEnabled && !geo && (
              <p className="text-xs text-amber-700">
                Tip: tap “Use my location” so we can check you’re within our delivery area.
              </p>
            )}

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="is_default" className="h-4 w-4" />
              Make this my default address
            </label>
            <div className="flex gap-2">
              <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
                Save address
              </button>
              {addresses.length > 0 && (
                <button type="button" onClick={() => setShowAddressForm(false)} className="rounded-lg border px-4 py-2 text-sm">
                  Cancel
                </button>
              )}
            </div>
          </form>
        ) : (
          <button onClick={() => setShowAddressForm(true)} className="mt-3 text-sm font-medium text-emerald-600">
            + Add a new address
          </button>
        )}
      </section>

      {/* --- Payment method --- */}
      <section className="mt-2 bg-white px-4 py-3">
        <h2 className="mb-2 text-sm font-semibold">Payment</h2>
        <div className="space-y-2">
          {/* COD — always available. */}
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border p-3">
            <input type="radio" name="payment" checked={method === 'cod'} onChange={() => setMethod('cod')} />
            <span className="text-sm">Cash on Delivery</span>
          </label>

          {/* Razorpay — only when configured; otherwise shown disabled. */}
          <label className={`flex items-center gap-3 rounded-lg border p-3 ${razorpayEnabled ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}>
            <input
              type="radio"
              name="payment"
              disabled={!razorpayEnabled}
              checked={method === 'razorpay'}
              onChange={() => setMethod('razorpay')}
            />
            <span className="text-sm">
              UPI / Cards (Razorpay){!razorpayEnabled && ' — not configured'}
            </span>
          </label>
        </div>
      </section>

      {/* --- Bill summary (server-priced) --- */}
      <section className="mt-2 bg-white px-4 py-3 text-sm">
        <h2 className="mb-2 font-semibold">Bill details</h2>
        <Row label="Item total" value={formatMoney(currencySymbol, summary.subtotal)} />
        <Row label="Delivery charge" value={summary.deliveryCharge === 0 ? 'FREE' : formatMoney(currencySymbol, summary.deliveryCharge)} />
        {summary.discount > 0 && (
          <Row
            label={`Coupon discount${summary.couponCode ? ` (${summary.couponCode})` : ''}`}
            value={`- ${formatMoney(currencySymbol, summary.discount)}`}
          />
        )}
        <div className="mt-2 flex justify-between border-t pt-2 text-base font-bold">
          <span>To pay</span>
          <span>{formatMoney(currencySymbol, summary.total)}</span>
        </div>
      </section>

      {/* --- Place order (fixed bottom) --- */}
      <div className="fixed inset-x-0 bottom-0 mx-auto max-w-md border-t bg-white p-3">
        {/* Geofence block message for the selected address. */}
        {selected && !selectedServiceable && (
          <p className="mb-2 text-center text-xs font-medium text-red-600">
            {selected.reason === 'no_address_location'
              ? 'Add a precise location to this address to continue.'
              : "Sorry, we don't deliver here yet."}
          </p>
        )}
        {error && <p className="mb-2 text-center text-xs font-medium text-red-600">{error}</p>}
        <button
          onClick={handlePlaceOrder}
          disabled={placing || selectedAddressId === null || !selectedServiceable}
          className="flex w-full items-center justify-between rounded-xl bg-emerald-600 px-4 py-3 text-white disabled:opacity-50"
        >
          <span className="text-sm font-bold">{formatMoney(currencySymbol, summary.total)}</span>
          <span className="text-sm font-bold">
            {placing ? 'Processing…' : method === 'cod' ? 'Place order (COD)' : 'Pay & place order'}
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
  return <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">{children}</main>;
}

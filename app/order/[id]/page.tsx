/**
 * app/order/[id]/page.tsx
 *
 * Order-success / confirmation page. After placing an order the customer lands
 * here with the order id in the URL. We load the order (and its items) from the
 * DB and show the confirmation, the itemised bill (from the saved snapshots, so
 * it stays correct forever), the delivery address, and payment details.
 *
 * Access is scoped to the customer's own guest id, so one customer can't read
 * another's order by guessing the number.
 */

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getOrderById } from '@/lib/orders';
import { getUserId } from '@/lib/user';
import { getSetting } from '@/lib/settings';
import { formatMoney } from '@/lib/format';
import StatusTimeline from '@/components/orders/StatusTimeline';

export const dynamic = 'force-dynamic';

export default async function OrderSuccessPage({
  params,
}: {
  params: { id: string };
}) {
  const id = Number(params.id);

  // Only let the customer see their OWN order (scoped to the logged-in user).
  const userId = await getUserId();
  const order = userId ? await getOrderById(id, userId) : null;
  if (!order) notFound();

  // Currency symbol from settings (never hardcoded).
  const currencySymbol = await getSetting('currency_symbol');

  return (
    <main className="mx-auto min-h-screen max-w-md bg-gray-50 px-4 py-8">
      {/* Confirmation header with the order id. */}
      <div className="rounded-2xl bg-white p-6 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-3xl">
          ✅
        </div>
        <h1 className="text-lg font-bold">Order placed!</h1>
        <p className="mt-1 text-sm text-gray-500">
          Your order id is <span className="font-semibold text-gray-800">#{order.id}</span>
        </p>
        <p className="mt-1 text-xs text-gray-400">
          Status: {order.status} · Payment: {order.payment_method.toUpperCase()} ({order.payment_status})
        </p>
      </div>

      {/* Itemised list — from snapshots, so it never changes if products are edited. */}
      <section className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-2 text-sm font-semibold">Items</h2>
        <ul className="divide-y">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between py-2 text-sm">
              <span>
                {item.name_snapshot}
                <span className="text-gray-400"> × {item.qty}</span>
              </span>
              <span className="font-medium">
                {formatMoney(currencySymbol, item.price_snapshot * item.qty)}
              </span>
            </li>
          ))}
        </ul>

        {/* Totals (the authoritative values stored on the order). */}
        <div className="mt-2 space-y-0.5 border-t pt-2 text-sm">
          <Row label="Item total" value={formatMoney(currencySymbol, order.subtotal)} />
          <Row
            label="Delivery charge"
            value={
              order.delivery_charge === 0
                ? 'FREE'
                : formatMoney(currencySymbol, order.delivery_charge)
            }
          />
          {order.discount > 0 && (
            <Row
              label={`Coupon discount${order.coupon_code ? ` (${order.coupon_code})` : ''}`}
              value={`- ${formatMoney(currencySymbol, order.discount)}`}
            />
          )}
          <div className="mt-1 flex justify-between border-t pt-1 text-base font-bold">
            <span>Total</span>
            <span>{formatMoney(currencySymbol, order.total)}</span>
          </div>
        </div>
      </section>

      {/* Live tracking timeline. */}
      <section className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold">Track your order</h2>
        <StatusTimeline status={order.status} />
        <Link
          href={`/orders/${order.id}`}
          className="mt-3 inline-block text-xs font-medium text-emerald-700 hover:underline"
        >
          Open tracking page →
        </Link>
      </section>

      {/* Delivery address snapshot. */}
      <section className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-1 text-sm font-semibold">Delivering to</h2>
        <p className="text-sm text-gray-600">
          {order.address_snapshot.label && (
            <span className="font-semibold">{order.address_snapshot.label}: </span>
          )}
          {order.address_snapshot.address_text}
        </p>
      </section>

      {/* Actions. */}
      <div className="mt-6 space-y-2">
        <Link
          href="/"
          className="block rounded-xl bg-emerald-600 px-4 py-3 text-center text-sm font-semibold text-white"
        >
          Continue shopping
        </Link>
        <Link
          href="/orders"
          className="block rounded-xl border border-gray-300 bg-white px-4 py-3 text-center text-sm font-semibold"
        >
          View order history
        </Link>
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500">{label}</span>
      <span>{value}</span>
    </div>
  );
}

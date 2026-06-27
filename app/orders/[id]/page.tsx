/**
 * app/orders/[id]/page.tsx
 *
 * Customer ORDER TRACKING screen. Shows the live status timeline (Placed →
 * Packed → Out for delivery → Delivered), the itemised bill (incl. any coupon),
 * the delivery address, and a Reorder button. Scoped to the logged-in owner so
 * nobody can read someone else's order.
 */

import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { getUserId } from '@/lib/user';
import { getOrderById } from '@/lib/orders';
import { getSetting } from '@/lib/settings';
import { formatMoney } from '@/lib/format';
import StatusBadge from '@/components/orders/StatusBadge';
import StatusTimeline from '@/components/orders/StatusTimeline';
import ReorderButton from '@/components/orders/ReorderButton';

export const dynamic = 'force-dynamic';

export default async function OrderTrackingPage({ params }: { params: { id: string } }) {
  const userId = await getUserId();
  if (!userId) redirect(`/login?next=/orders/${params.id}`);

  const id = Number(params.id);
  const [order, currencySymbol] = await Promise.all([
    getOrderById(id, userId), // scoped to this user
    getSetting('currency_symbol'),
  ]);
  if (!order) notFound();

  return (
    <main className="mx-auto min-h-screen max-w-md bg-gray-50 pb-10">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b bg-white px-4 py-3">
        <Link href="/orders" aria-label="Back to orders" className="text-lg">←</Link>
        <h1 className="text-base font-bold">Order #{order.id}</h1>
        <StatusBadge status={order.status} />
      </header>

      {/* Tracking timeline */}
      <section className="mt-2 bg-white px-4 py-4">
        <h2 className="mb-3 text-sm font-semibold">Tracking</h2>
        <StatusTimeline status={order.status} />
      </section>

      {/* Items + bill (with coupon discount) */}
      <section className="mt-2 bg-white px-4 py-3">
        <h2 className="mb-2 text-sm font-semibold">Items</h2>
        <ul className="divide-y">
          {order.items.map((it) => (
            <li key={it.id} className="flex justify-between py-2 text-sm">
              <span>{it.name_snapshot} <span className="text-gray-400">× {it.qty}</span></span>
              <span className="font-medium">{formatMoney(currencySymbol, it.price_snapshot * it.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 space-y-0.5 border-t pt-2 text-sm">
          <Row label="Item total" value={formatMoney(currencySymbol, order.subtotal)} />
          <Row label="Delivery" value={order.delivery_charge === 0 ? 'FREE' : formatMoney(currencySymbol, order.delivery_charge)} />
          {order.discount > 0 && (
            <Row label={`Discount${order.coupon_code ? ` (${order.coupon_code})` : ''}`} value={`- ${formatMoney(currencySymbol, order.discount)}`} />
          )}
          <div className="mt-1 flex justify-between border-t pt-1 text-base font-bold">
            <span>Total</span>
            <span>{formatMoney(currencySymbol, order.total)}</span>
          </div>
          <p className="pt-1 text-xs text-gray-400">
            Payment: {order.payment_method.toUpperCase()} ({order.payment_status})
          </p>
        </div>
      </section>

      {/* Address */}
      <section className="mt-2 bg-white px-4 py-3 text-sm">
        <h2 className="mb-1 font-semibold">Delivering to</h2>
        <p className="text-gray-600">
          {order.address_snapshot.label && <span className="font-semibold">{order.address_snapshot.label}: </span>}
          {order.address_snapshot.address_text}
        </p>
      </section>

      {/* Reorder */}
      <div className="p-4">
        <ReorderButton orderId={order.id} />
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

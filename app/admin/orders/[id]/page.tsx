/**
 * app/admin/orders/[id]/page.tsx
 *
 * Order detail for the owner: the items, totals (incl. any coupon), the delivery
 * address, the customer's phone, and the controls to MOVE the order through its
 * lifecycle. Each status button posts to updateOrderStatusAction (which also
 * notifies the customer).
 */

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAdminOrderById } from '@/lib/orders';
import { getSetting } from '@/lib/settings';
import { formatMoney } from '@/lib/format';
import { ADMIN_SETTABLE_STATUSES, ORDER_STATUS_LABELS, type OrderStatus } from '@/lib/orderStatus';
import StatusBadge from '@/components/orders/StatusBadge';
import { updateOrderStatusAction } from '../../actions';
import { assertAdminAccess } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export default async function AdminOrderDetailPage({ params }: { params: { id: string } }) {
  // Block non-admins before any data loads (see lib/admin).
  await assertAdminAccess();
  const id = Number(params.id);
  const [result, currencySymbol] = await Promise.all([
    getAdminOrderById(id),
    getSetting('currency_symbol'),
  ]);
  if (!result) notFound();
  const { order, customerPhone } = result;

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-4 flex items-center gap-2">
        <Link href="/admin/orders" className="text-sm text-gray-500 hover:underline">← Orders</Link>
        <h1 className="text-xl font-bold">Order #{order.id}</h1>
        <StatusBadge status={order.status} />
      </div>

      {/* --- Change status --- */}
      <section className="mb-4 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold">Update status</h2>
        <div className="flex flex-wrap gap-2">
          {ADMIN_SETTABLE_STATUSES.map((s) => {
            const isCurrent = order.status === s;
            return (
              <form key={s} action={updateOrderStatusAction.bind(null, order.id, s)}>
                <button
                  disabled={isCurrent}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    isCurrent
                      ? 'bg-gray-100 text-gray-400'
                      : s === 'cancelled'
                        ? 'bg-red-50 text-red-600'
                        : 'bg-emerald-600 text-white'
                  }`}
                >
                  {ORDER_STATUS_LABELS[s as OrderStatus]}
                </button>
              </form>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-gray-400">
          Changing the status notifies the customer (if a provider is configured).
        </p>
      </section>

      {/* --- Customer + payment --- */}
      <section className="mb-4 rounded-xl border border-gray-200 bg-white p-4 text-sm">
        <p><span className="text-gray-500">Customer:</span> {customerPhone ?? 'unknown'}</p>
        <p><span className="text-gray-500">Payment:</span> {order.payment_method.toUpperCase()} ({order.payment_status})</p>
        <p><span className="text-gray-500">Placed:</span> {new Date(order.created_at).toLocaleString()}</p>
      </section>

      {/* --- Items --- */}
      <section className="mb-4 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold">Items</h2>
        <ul className="divide-y">
          {order.items.map((it) => (
            <li key={it.id} className="flex justify-between py-2 text-sm">
              <span>{it.name_snapshot} <span className="text-gray-400">× {it.qty}</span></span>
              <span className="font-medium">{formatMoney(currencySymbol, it.price_snapshot * it.qty)}</span>
            </li>
          ))}
        </ul>
        {/* Totals incl. coupon discount. */}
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
        </div>
      </section>

      {/* --- Delivery address --- */}
      <section className="rounded-xl border border-gray-200 bg-white p-4 text-sm">
        <h2 className="mb-1 font-semibold">Delivery address</h2>
        <p className="text-gray-600">
          {order.address_snapshot.label && <span className="font-semibold">{order.address_snapshot.label}: </span>}
          {order.address_snapshot.address_text}
        </p>
      </section>
    </div>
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

/**
 * app/admin/orders/page.tsx
 *
 * The owner's order list. Shows every order (newest first) with customer, total,
 * payment, and status, and lets the owner filter by status via the chips at top.
 * Clicking an order opens its detail page where the status can be changed.
 */

import Link from 'next/link';
import { getAllOrders } from '@/lib/orders';
import { getSetting } from '@/lib/settings';
import { formatMoney } from '@/lib/format';
import { ORDER_STATUS_FLOW, ORDER_STATUS_LABELS, type OrderStatus } from '@/lib/orderStatus';
import StatusBadge from '@/components/orders/StatusBadge';
import { assertAdminAccess } from '@/lib/admin';

export const dynamic = 'force-dynamic';

// The status filters offered as chips. "All" clears the filter.
const FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'All' },
  ...ORDER_STATUS_FLOW.map((s) => ({ value: s, label: ORDER_STATUS_LABELS[s as OrderStatus] })),
  { value: 'cancelled', label: 'Cancelled' },
];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: { status?: string };
}) {
  // Block non-admins before any data loads (see lib/admin).
  await assertAdminAccess();
  const activeStatus = searchParams.status ?? '';
  const [orders, currencySymbol] = await Promise.all([
    getAllOrders({ status: activeStatus || undefined }),
    getSetting('currency_symbol'),
  ]);

  return (
    <div>
      <h1 className="mb-3 text-xl font-bold">Orders</h1>

      {/* Filter chips — each links to the same page with a ?status= query. */}
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const isActive = activeStatus === f.value;
          const href = f.value ? `/admin/orders?status=${f.value}` : '/admin/orders';
          return (
            <Link
              key={f.label}
              href={href}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                isActive ? 'bg-gray-900 text-white' : 'bg-white text-gray-600 border border-gray-200'
              }`}
            >
              {f.label}
            </Link>
          );
        })}
      </div>

      {orders.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
          No orders{activeStatus ? ` with status “${activeStatus}”` : ' yet'}.
        </p>
      ) : (
        <ul className="space-y-2">
          {orders.map((o) => (
            <li key={o.id}>
              <Link
                href={`/admin/orders/${o.id}`}
                className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-3 hover:border-emerald-400"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    Order #{o.id}
                    <span className="ml-2 font-normal text-gray-500">
                      {o.customer_phone ?? 'unknown'}
                    </span>
                  </p>
                  <p className="text-xs text-gray-500">
                    {o.item_count} item{o.item_count !== 1 ? 's' : ''} ·{' '}
                    {o.payment_method.toUpperCase()} ({o.payment_status}) ·{' '}
                    {new Date(o.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-sm font-bold">{formatMoney(currencySymbol, o.total)}</span>
                  <StatusBadge status={o.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

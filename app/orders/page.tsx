/**
 * app/orders/page.tsx
 *
 * The customer's ORDER HISTORY. Login-gated (like checkout). Lists the user's
 * past orders newest-first with status, total and date, a link to track each
 * order, and a one-tap Reorder button.
 */

import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUserId } from '@/lib/user';
import { getOrdersForUser } from '@/lib/orders';
import { getSetting } from '@/lib/settings';
import { formatMoney } from '@/lib/format';
import StatusBadge from '@/components/orders/StatusBadge';
import ReorderButton from '@/components/orders/ReorderButton';

export const dynamic = 'force-dynamic';

export default async function OrderHistoryPage() {
  // Only logged-in users have a history.
  const userId = await getUserId();
  if (!userId) redirect('/login?next=/orders');

  const [orders, currencySymbol] = await Promise.all([
    getOrdersForUser(userId),
    getSetting('currency_symbol'),
  ]);

  return (
    <main className="mx-auto min-h-screen max-w-md bg-gray-50 pb-10">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b bg-white px-4 py-3">
        <Link href="/" aria-label="Back to store" className="text-lg">←</Link>
        <h1 className="text-base font-bold">Your orders</h1>
      </header>

      {orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-4 py-20 text-center">
          <p className="mb-4 text-gray-500">You haven’t placed any orders yet.</p>
          <Link href="/" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
            Start shopping
          </Link>
        </div>
      ) : (
        <ul className="space-y-2 p-3">
          {orders.map((o) => (
            <li key={o.id} className="rounded-xl border border-gray-200 bg-white p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">Order #{o.id}</p>
                  <p className="text-xs text-gray-500">
                    {o.item_count} item{o.item_count !== 1 ? 's' : ''} ·{' '}
                    {new Date(o.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-sm font-bold">{formatMoney(currencySymbol, o.total)}</span>
                  <StatusBadge status={o.status} />
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between border-t pt-2">
                <Link href={`/orders/${o.id}`} className="text-xs font-medium text-gray-600 hover:underline">
                  Track order →
                </Link>
                <ReorderButton orderId={o.id} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

/**
 * app/admin/page.tsx
 *
 * Admin dashboard: catalog counts, a basic DAILY REVENUE snapshot, and a
 * TOP-SELLING products list. Everything is read live from the DB (revenue and
 * top sellers come from real order data, not hardcoded).
 */

import Link from 'next/link';
import { getCategories } from '@/lib/categories';
import { getProducts } from '@/lib/products';
import { getRevenueStats, getTopProducts } from '@/lib/orders';
import { getSetting } from '@/lib/settings';
import { formatMoney } from '@/lib/format';
import { assertAdminAccess } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export default async function AdminDashboard() {
  // Block non-admins before any data loads (see lib/admin).
  await assertAdminAccess();
  // Pull catalog + sales data in parallel.
  const [categories, products, revenue, topProducts, currencySymbol] = await Promise.all([
    getCategories(),
    getProducts(),
    getRevenueStats(),
    getTopProducts(5),
    getSetting('currency_symbol'),
  ]);

  const outOfStock = products.filter((p) => p.stock === 0).length;

  // Catalog count cards.
  const cards = [
    { label: 'Products', value: String(products.length), href: '/admin/products' },
    { label: 'Categories', value: String(categories.length), href: '/admin/categories' },
    { label: 'Out of stock', value: String(outOfStock), href: '/admin/products' },
    { label: "Today's orders", value: String(revenue.todayOrders), href: '/admin/orders' },
  ];

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold">Dashboard</h1>

      {/* Revenue snapshot (today + last 7 days). */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="text-2xl font-bold text-emerald-700">
            {formatMoney(currencySymbol, revenue.todayRevenue)}
          </div>
          <div className="text-sm text-emerald-700">Revenue today</div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="text-2xl font-bold">{formatMoney(currencySymbol, revenue.weekRevenue)}</div>
          <div className="text-sm text-gray-500">Revenue (last 7 days)</div>
        </div>
      </div>

      {/* Catalog count cards. */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm hover:border-emerald-400"
          >
            <div className="text-2xl font-bold">{card.value}</div>
            <div className="text-sm text-gray-500">{card.label}</div>
          </Link>
        ))}
      </div>

      {/* Top-selling products (by quantity, from order history). */}
      <section className="mt-6 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold">Top sellers</h2>
        {topProducts.length === 0 ? (
          <p className="text-sm text-gray-500">No sales yet.</p>
        ) : (
          <ol className="space-y-1">
            {topProducts.map((p, i) => (
              <li key={p.name} className="flex justify-between text-sm">
                <span>
                  <span className="mr-2 text-gray-400">{i + 1}.</span>
                  {p.name}
                </span>
                <span className="text-gray-600">
                  {p.qty} sold · {formatMoney(currencySymbol, p.revenue)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="mt-6 flex gap-3">
        <Link href="/admin/products/new" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
          + Add product
        </Link>
        <Link href="/admin/orders" className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold">
          View orders
        </Link>
      </div>
    </div>
  );
}

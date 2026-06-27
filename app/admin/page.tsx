/**
 * app/admin/page.tsx
 *
 * Admin dashboard landing page. Shows a few live counts (so the owner can see
 * the catalog is wired up) and quick links into each management screen. Counts
 * are read from the DB, not hardcoded.
 */

import Link from 'next/link';
import { getCategories } from '@/lib/categories';
import { getProducts } from '@/lib/products';

export const dynamic = 'force-dynamic';

export default async function AdminDashboard() {
  // Pull everything (no active filter) so counts reflect the full catalog.
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts(),
  ]);

  // Derived counts shown on the dashboard cards.
  const activeProducts = products.filter((p) => p.is_active).length;
  const outOfStock = products.filter((p) => p.stock === 0).length;

  // Small inline card model so the cards render from data, not repeated markup.
  const cards = [
    { label: 'Categories', value: categories.length, href: '/admin/categories' },
    { label: 'Products', value: products.length, href: '/admin/products' },
    { label: 'Active products', value: activeProducts, href: '/admin/products' },
    { label: 'Out of stock', value: outOfStock, href: '/admin/products' },
  ];

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold">Dashboard</h1>

      <div className="grid grid-cols-2 gap-3">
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

      <div className="mt-6 flex gap-3">
        <Link
          href="/admin/products/new"
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
        >
          + Add product
        </Link>
        <Link
          href="/admin/categories"
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold"
        >
          Manage categories
        </Link>
      </div>
    </div>
  );
}

/**
 * app/admin/products/page.tsx
 *
 * Product list — the owner's main catalog screen. Shows every product (active or
 * not) with its price, discount, stock and category, plus quick actions: toggle
 * Active, toggle Trending, Edit, and Delete. All writes go through server actions.
 */

import Link from 'next/link';
import { getProducts } from '@/lib/products';
import { getCategories } from '@/lib/categories';
import { getSetting } from '@/lib/settings';
import { formatMoney } from '@/lib/format';
import {
  deleteProductAction,
  toggleProductActiveAction,
  toggleProductTrendingAction,
} from '../actions';
import { assertAdminAccess } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export default async function AdminProductsPage() {
  // Block non-admins before any data loads (see lib/admin).
  await assertAdminAccess();
  // Load the full catalog plus the currency symbol (from settings, not hardcoded).
  const [products, categories, currencySymbol] = await Promise.all([
    getProducts(),
    getCategories(),
    getSetting('currency_symbol'),
  ]);

  // Map category id → name so each row can show its category without re-querying.
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));

  return (
    <div>
      {/* Header with the "add" button. */}
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">Products ({products.length})</h1>
        <Link
          href="/admin/products/new"
          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white"
        >
          + Add product
        </Link>
      </div>

      {/* Empty state guides the owner to add their first product. */}
      {products.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
          No products yet. Click “Add product” to create your first one.
        </p>
      ) : (
        <ul className="space-y-2">
          {products.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-3"
            >
              {/* Thumbnail (or placeholder). */}
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-50">
                {p.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image_url} alt={p.name} className="h-full w-full object-contain" />
                ) : (
                  <span className="text-xl">🛒</span>
                )}
              </div>

              {/* Main info: name, category, price + discount, stock. */}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{p.name}</p>
                <p className="text-xs text-gray-500">
                  {p.category_id ? categoryName.get(p.category_id) ?? 'Unknown' : 'Uncategorised'}
                  {p.unit ? ` · ${p.unit}` : ''}
                </p>
                <p className="text-xs">
                  <span className="font-semibold">{formatMoney(currencySymbol, p.price)}</span>
                  {p.mrp > p.price && (
                    <span className="ml-1 text-gray-400 line-through">
                      {formatMoney(currencySymbol, p.mrp)}
                    </span>
                  )}
                  {p.discount > 0 && <span className="ml-1 text-emerald-600">{p.discount}% off</span>}
                  {/* Stock shown red when zero so it stands out. */}
                  <span className={`ml-2 ${p.stock === 0 ? 'text-red-600' : 'text-gray-500'}`}>
                    Stock: {p.stock}
                  </span>
                </p>
              </div>

              {/* Quick toggles + edit + delete. Each toggle posts the flipped
                  value through a one-button server-action form. */}
              <div className="flex shrink-0 flex-col items-end gap-1">
                <div className="flex gap-1">
                  <form action={toggleProductActiveAction.bind(null, p.id, !p.is_active)}>
                    <button
                      className={`rounded px-2 py-1 text-xs font-medium ${
                        p.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {p.is_active ? 'Active' : 'Hidden'}
                    </button>
                  </form>
                  <form action={toggleProductTrendingAction.bind(null, p.id, !p.is_trending)}>
                    <button
                      className={`rounded px-2 py-1 text-xs font-medium ${
                        p.is_trending ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {p.is_trending ? '🔥 Trending' : 'Trending?'}
                    </button>
                  </form>
                </div>
                <div className="flex gap-1">
                  <Link
                    href={`/admin/products/${p.id}/edit`}
                    className="rounded bg-gray-900 px-2 py-1 text-xs font-medium text-white"
                  >
                    Edit
                  </Link>
                  {/* Delete is a server-action form so it works without client JS. */}
                  <form action={deleteProductAction.bind(null, p.id)}>
                    <button className="rounded bg-red-50 px-2 py-1 text-xs font-medium text-red-600">
                      Delete
                    </button>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

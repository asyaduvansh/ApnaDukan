'use client';

/**
 * components/Storefront.tsx
 *
 * The interactive part of the home page. It receives ALL categories and
 * products from the server (already loaded from the DB) and handles the
 * client-side search box that filters products by name.
 *
 * Layout it produces:
 *   1. A search bar.
 *   2. A "Trending" row (products flagged is_trending in the DB).
 *   3. One CategoryRow per active category, in the owner's sort_order.
 *
 * It's a CLIENT component only because of the live search state; the data itself
 * still comes entirely from the database (passed down as props). Nothing here is
 * hardcoded — sections, names, prices, the currency symbol all flow from props.
 */

import { useMemo, useState } from 'react';
import type { Category, Product } from '@/lib/types';
import CategoryRow from './CategoryRow';

interface StorefrontProps {
  categories: Category[]; // active categories, already in sort_order
  products: Product[]; // active products
  currencySymbol: string; // settings.currency_symbol
}

export default function Storefront({
  categories,
  products,
  currencySymbol,
}: StorefrontProps) {
  // What the customer has typed into the search box.
  const [search, setSearch] = useState('');

  // Apply the name filter once per keystroke (memoised so we don't refilter on
  // every unrelated render). Case-insensitive "contains" match.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [search, products]);

  // The Trending row is just the filtered products flagged is_trending.
  const trending = filtered.filter((p) => p.is_trending);

  // Did the search match anything at all? Used to show a friendly empty state.
  const hasAnyResults = filtered.length > 0;

  return (
    <div className="mx-auto max-w-md pb-10">
      {/* Search bar — filters the lists below as the customer types. */}
      <div className="px-4 pt-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search for products…"
          className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500"
        />
      </div>

      {/* Trending first (built from is_trending data, not a hardcoded list). */}
      <CategoryRow
        title="Trending"
        icon="🔥"
        products={trending}
        currencySymbol={currencySymbol}
      />

      {/* One row per category, in the owner-defined order. Each row pulls only
          the products that belong to that category (and match the search). */}
      {categories.map((category) => (
        <CategoryRow
          key={category.id}
          title={category.name}
          icon={category.icon}
          products={filtered.filter((p) => p.category_id === category.id)}
          currencySymbol={currencySymbol}
        />
      ))}

      {/* Friendly message when a search matches nothing. */}
      {!hasAnyResults && (
        <p className="px-4 py-10 text-center text-sm text-gray-500">
          No products match “{search}”.
        </p>
      )}
    </div>
  );
}

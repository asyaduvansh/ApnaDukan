/**
 * components/CategoryRow.tsx
 *
 * A reusable horizontal section: a title (with optional icon) and a swipeable
 * row of ProductCards. Used for every category AND for the "Trending" row, so
 * there is no copy-pasted section markup.
 *
 * Presentational only — it just lays out whatever products it is handed. If the
 * list is empty it renders nothing, so empty categories don't leave blank gaps.
 */

import type { Product } from '@/lib/types';
import ProductCard from './ProductCard';

interface CategoryRowProps {
  title: string;
  icon?: string | null; // emoji/icon shown before the title
  products: Product[];
  currencySymbol: string; // from settings — passed down to each card
}

export default function CategoryRow({
  title,
  icon,
  products,
  currencySymbol,
}: CategoryRowProps) {
  // Hide the whole section when there's nothing to show.
  if (products.length === 0) return null;

  return (
    <section className="py-3">
      {/* Section heading */}
      <h2 className="mb-2 flex items-center gap-1.5 px-4 text-base font-bold">
        {icon && <span aria-hidden>{icon}</span>}
        {title}
      </h2>

      {/* Horizontally scrollable card strip (mobile-first; swipe on touch). */}
      <div className="flex gap-3 overflow-x-auto px-4 pb-1">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            currencySymbol={currencySymbol}
          />
        ))}
      </div>
    </section>
  );
}

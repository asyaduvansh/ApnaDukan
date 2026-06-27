'use client';

/**
 * components/ProductCard.tsx
 *
 * The reusable product tile used everywhere on the storefront. It shows the
 * image, name, unit, price, struck-through MRP, the auto-calculated discount %,
 * and an Add button.
 *
 * It is a CLIENT component because the Add button needs a click handler. The
 * actual cart is built in a later phase (Phase 4), so for now Add just gives the
 * customer visual feedback — clearly marked below so no one mistakes it for a
 * finished cart.
 *
 * Out-of-stock state is driven entirely by DATA (product.stock === 0), never by
 * a hardcoded list: when stock is 0 we grey the card and show "Out of stock".
 */

import { useState } from 'react';
import type { Product } from '@/lib/types';
import { formatMoney } from '@/lib/format';

interface ProductCardProps {
  product: Product;
  currencySymbol: string; // from settings.currency_symbol — never hardcoded
}

export default function ProductCard({ product, currencySymbol }: ProductCardProps) {
  // Local-only feedback for the Add tap until the real cart exists.
  const [added, setAdded] = useState(false);

  // Whether this item can be bought right now (data-driven).
  const inStock = product.stock > 0;

  // Only show the MRP + discount when there is a genuine saving to display.
  const hasDiscount = product.mrp > product.price && product.discount > 0;

  return (
    <div className="relative flex w-36 shrink-0 flex-col rounded-xl border border-gray-200 bg-white p-2 shadow-sm">
      {/* Discount badge — value comes straight from the DB's auto column. */}
      {hasDiscount && (
        <span className="absolute left-2 top-2 z-10 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
          {product.discount}% OFF
        </span>
      )}

      {/* Product image (or a neutral placeholder when none is set). We use a
          plain <img> so any URL — uploaded file or external — just works. */}
      <div className="mb-2 flex h-24 items-center justify-center overflow-hidden rounded-lg bg-gray-50">
        {product.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_url}
            alt={product.name}
            className={`h-full w-full object-contain ${inStock ? '' : 'opacity-40'}`}
          />
        ) : (
          <span className="text-3xl">🛒</span>
        )}
      </div>

      {/* Name + unit. line-clamp keeps long names from breaking the layout. */}
      <p className="line-clamp-2 text-sm font-medium leading-tight">{product.name}</p>
      {product.unit && <p className="mt-0.5 text-xs text-gray-500">{product.unit}</p>}

      {/* Price row: selling price, with MRP struck through when discounted. */}
      <div className="mt-1 flex items-baseline gap-1">
        <span className="text-sm font-bold">
          {formatMoney(currencySymbol, product.price)}
        </span>
        {hasDiscount && (
          <span className="text-xs text-gray-400 line-through">
            {formatMoney(currencySymbol, product.mrp)}
          </span>
        )}
      </div>

      {/* Add button OR an out-of-stock label, decided by stock data. */}
      <div className="mt-2">
        {inStock ? (
          <button
            type="button"
            onClick={() => setAdded(true)}
            className="w-full rounded-lg border border-emerald-600 bg-emerald-50 py-1 text-xs font-bold text-emerald-700 active:bg-emerald-100"
          >
            {/* TODO (Phase 4): wire to the real cart. For now this is feedback only. */}
            {added ? 'Added ✓' : 'ADD'}
          </button>
        ) : (
          <span className="block w-full rounded-lg bg-gray-100 py-1 text-center text-xs font-semibold text-gray-400">
            Out of stock
          </span>
        )}
      </div>
    </div>
  );
}

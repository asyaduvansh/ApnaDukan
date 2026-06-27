'use client';

/**
 * components/ProductCard.tsx
 *
 * The reusable product tile used across the storefront. It shows the image,
 * name, unit, price, struck-through MRP, the auto-calculated discount %, and an
 * Add control wired to the real cart (lib/cart + CartProvider).
 *
 * The Add control becomes a +/- quantity stepper once the item is in the cart.
 * It never lets the customer pick more than `product.stock`. Out-of-stock state
 * is driven entirely by DATA (product.stock === 0), never hardcoded.
 */

import type { Product } from '@/lib/types';
import { formatMoney } from '@/lib/format';
import { useCart } from './cart/CartProvider';
import { useToast } from './ui/ToastProvider';

interface ProductCardProps {
  product: Product;
  currencySymbol: string; // from settings.currency_symbol — never hardcoded
}

export default function ProductCard({ product, currencySymbol }: ProductCardProps) {
  // Read this product's current quantity and the cart mutators.
  const { getQty, add, setQty } = useCart();
  const { push } = useToast(); // brief feedback when adding to the cart
  const qty = getQty(product.id);

  // Add to cart and show a quick confirmation toast.
  const addToCart = () => {
    add(product.id);
    push(`${product.name} added to cart`, 'success');
  };

  // Whether this item can be bought right now (data-driven).
  const inStock = product.stock > 0;
  // Only show MRP + discount when there is a genuine saving.
  const hasDiscount = product.mrp > product.price && product.discount > 0;
  // Don't let the stepper exceed available stock.
  const atStockLimit = qty >= product.stock;

  return (
    <div className="relative flex w-36 shrink-0 flex-col rounded-xl border border-gray-200 bg-white p-2 shadow-sm">
      {/* Discount badge — value comes straight from the DB's auto column. */}
      {hasDiscount && (
        <span className="absolute left-2 top-2 z-10 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
          {product.discount}% OFF
        </span>
      )}

      {/* Product image (or a neutral placeholder when none is set). */}
      <div className="mb-2 flex h-24 items-center justify-center overflow-hidden rounded-lg bg-gray-50">
        {product.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_url}
            alt={product.name}
            // Lazy-load + async-decode so off-screen product images don't block
            // the first paint (faster storefront on mobile).
            loading="lazy"
            decoding="async"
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

      {/* Add button OR a +/- stepper OR an out-of-stock label — chosen by data. */}
      <div className="mt-2">
        {!inStock ? (
          <span className="block w-full rounded-lg bg-gray-100 py-1 text-center text-xs font-semibold text-gray-400">
            Out of stock
          </span>
        ) : qty === 0 ? (
          // Not in cart yet → a single Add button (shows a toast).
          <button
            type="button"
            onClick={addToCart}
            className="w-full rounded-lg border border-emerald-600 bg-emerald-50 py-1 text-xs font-bold text-emerald-700 active:bg-emerald-100"
          >
            ADD
          </button>
        ) : (
          // Already in cart → quantity stepper, capped at available stock.
          <div className="flex items-center justify-between rounded-lg bg-emerald-600 text-white">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => setQty(product.id, qty - 1)}
              className="px-3 py-1 text-sm font-bold active:bg-emerald-700"
            >
              −
            </button>
            <span className="text-sm font-bold">{qty}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              disabled={atStockLimit}
              onClick={() => add(product.id)}
              className="px-3 py-1 text-sm font-bold active:bg-emerald-700 disabled:opacity-40"
            >
              +
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

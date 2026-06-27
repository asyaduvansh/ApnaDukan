/**
 * lib/cart.ts
 *
 * SERVER-SIDE cart pricing — the single source of truth for money in this app.
 *
 * The browser only ever stores product ids + quantities (see CartProvider). It
 * NEVER tells the server a price. This module takes those {productId, qty}
 * pairs, looks the products up in the database, and recomputes everything:
 * each line price, the subtotal, the delivery charge, the free-delivery nudge,
 * the minimum-order check, and the grand total.
 *
 * Both the cart page and checkout call `priceCart`, and the order-placement code
 * calls it again at the moment of purchase — so the customer is always charged
 * the real, current DB price, exactly per CLAUDE.md's "never trust the client".
 */

import { getProductsByIds } from './products';
import { getSettingNumber, getSetting } from './settings';
import { validateCoupon } from './coupons';

// What the client sends us: just an id and a quantity. No prices.
export interface CartItem {
  productId: number;
  qty: number;
}

// A priced line, ready to display. price/lineTotal come from the DB, not the client.
export interface CartLine {
  productId: number;
  name: string;
  unit: string | null;
  imageUrl: string | null;
  price: number; // authoritative unit price from the DB
  qty: number; // clamped to available stock
  lineTotal: number; // price * qty
  stock: number; // so the UI can cap the quantity stepper
}

// The full, server-computed picture of the cart.
export interface CartSummary {
  lines: CartLine[];
  currencySymbol: string;
  subtotal: number;
  deliveryCharge: number;
  total: number;
  freeDeliveryThreshold: number;
  amountForFreeDelivery: number; // 0 once free delivery is reached
  freeDeliveryUnlocked: boolean;
  minOrderValue: number;
  meetsMinOrder: boolean;
  itemCount: number; // total quantity across all lines
  // Coupon outcome (server-validated). discount is the amount taken off; couponCode
  // is the applied code (null if none/invalid); couponError explains a rejection.
  discount: number;
  couponCode: string | null;
  couponError: string | null;
}

// Round to 2 decimals to avoid floating-point money artefacts (e.g. 0.1+0.2).
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Price a cart from raw {productId, qty} items.
 *
 * Items pointing at products that are now hidden, deleted, or out of stock are
 * dropped; quantities are clamped to the stock actually available. The result is
 * safe to both display AND charge.
 */
export async function priceCart(
  items: CartItem[],
  couponCode?: string | null,
): Promise<CartSummary> {
  // Keep only sane items (positive whole quantities) and collect their ids.
  const cleanItems = items
    .map((i) => ({ productId: Number(i.productId), qty: Math.floor(Number(i.qty)) }))
    .filter((i) => Number.isInteger(i.productId) && i.qty > 0);

  const ids = [...new Set(cleanItems.map((i) => i.productId))];

  // One DB read for all products, then index by id for quick lookup.
  const products = await getProductsByIds(ids);
  const byId = new Map(products.map((p) => [p.id, p]));

  // Build the priced lines, dropping anything unavailable and clamping to stock.
  const lines: CartLine[] = [];
  for (const item of cleanItems) {
    const product = byId.get(item.productId);
    if (!product || product.stock <= 0) continue; // unavailable → drop it

    const qty = Math.min(item.qty, product.stock); // never order more than we have
    lines.push({
      productId: product.id,
      name: product.name,
      unit: product.unit,
      imageUrl: product.image_url,
      price: product.price,
      qty,
      lineTotal: round2(product.price * qty),
      stock: product.stock,
    });
  }

  // Subtotal is the sum of the (server-computed) line totals.
  const subtotal = round2(lines.reduce((sum, l) => sum + l.lineTotal, 0));

  // Delivery rules come straight from the `settings` table — owner-editable,
  // never hardcoded (see CLAUDE.md). Read them in parallel.
  const [freeDeliveryThreshold, deliveryChargeSetting, minOrderValue, currencySymbol] =
    await Promise.all([
      getSettingNumber('free_delivery_threshold'),
      getSettingNumber('delivery_charge'),
      getSettingNumber('min_order_value'),
      getSetting('currency_symbol'),
    ]);

  // Free delivery once the subtotal reaches the threshold; otherwise charge the
  // flat delivery fee. An empty cart is never charged delivery.
  const freeDeliveryUnlocked = subtotal > 0 && subtotal >= freeDeliveryThreshold;
  const deliveryCharge = subtotal > 0 && !freeDeliveryUnlocked ? deliveryChargeSetting : 0;

  // How much more the customer must add to unlock free delivery (for the nudge).
  const amountForFreeDelivery =
    subtotal > 0 && subtotal < freeDeliveryThreshold
      ? round2(freeDeliveryThreshold - subtotal)
      : 0;

  // Apply a coupon if one was provided. We validate it on the SERVER against the
  // server-computed subtotal; an invalid/expired code just yields no discount and
  // a message (the order is never blocked by a bad coupon).
  let discount = 0;
  let appliedCode: string | null = null;
  let couponError: string | null = null;
  if (couponCode && couponCode.trim() !== '') {
    const result = await validateCoupon(couponCode, subtotal);
    if (result.ok) {
      discount = result.discount;
      appliedCode = result.code;
    } else {
      couponError = result.error;
    }
  }

  // Total never drops below zero, even if a flat coupon exceeds the bill.
  const total = Math.max(0, round2(subtotal + deliveryCharge - discount));

  return {
    lines,
    currencySymbol,
    subtotal,
    deliveryCharge,
    total,
    freeDeliveryThreshold,
    amountForFreeDelivery,
    freeDeliveryUnlocked,
    minOrderValue,
    // When min_order_value is 0 this is always true (no minimum enforced).
    meetsMinOrder: subtotal >= minOrderValue,
    itemCount: lines.reduce((sum, l) => sum + l.qty, 0),
    discount,
    couponCode: appliedCode,
    couponError,
  };
}

'use server';

/**
 * app/cart/actions.ts
 *
 * SERVER ACTIONS for the cart and checkout flow. Per CLAUDE.md, every write runs
 * on the server and totals are recomputed here from the DB — the client's job is
 * only to say WHICH products and HOW MANY.
 *
 *   priceCartAction   - re-price a cart for display (cart + checkout screens).
 *   createAddressAction - save a delivery address (checkout form).
 *   placeOrderAction  - the real purchase: re-price, validate, write the order.
 */

import { revalidatePath } from 'next/cache';

import { priceCart, type CartItem } from '@/lib/cart';
import { getOrCreateUserId } from '@/lib/user';
import { createAddress, getAddressForUser } from '@/lib/addresses';
import { createOrder, type AddressSnapshot } from '@/lib/orders';
import { getSettingBool } from '@/lib/settings';

// Re-price the given cart items on the server and return the full summary.
// Read-only, but it's a server action so the client can call it directly.
export async function priceCartAction(items: CartItem[]) {
  return priceCart(items);
}

// Save a new delivery address from the checkout form, then refresh the page so
// the new (default) address shows up and is pre-selected.
export async function createAddressAction(form: FormData): Promise<void> {
  const userId = getOrCreateUserId();

  // address_text is required; label is optional. lat/lng stay null for now and
  // will be captured by the Ola Maps picker in the geofence phase.
  const address_text = (form.get('address_text') ?? '').toString().trim();
  if (!address_text) throw new Error('Address is required.');

  await createAddress(userId, {
    label: (form.get('label') ?? '').toString().trim() || null,
    address_text,
    is_default: form.get('is_default') !== null,
  });

  revalidatePath('/checkout');
}

// The result the client gets back from placing an order.
export interface PlaceOrderResult {
  ok: boolean;
  orderId?: number;
  error?: string;
}

/**
 * Place an order (Cash on Delivery only for now).
 *
 * This is the security-critical path, so it re-derives EVERYTHING server-side:
 *   1. Identify the user (guest cookie for now).
 *   2. Refuse if the store is closed.
 *   3. Re-price the cart from live DB prices (ignores any client price).
 *   4. Enforce a non-empty cart and the minimum order value.
 *   5. Confirm the chosen address really belongs to this user.
 *   6. Write the order + items + stock changes in one transaction.
 */
export async function placeOrderAction(
  items: CartItem[],
  addressId: number,
  paymentMethod: string,
): Promise<PlaceOrderResult> {
  try {
    const userId = getOrCreateUserId();

    // The owner can pause ordering with the store_open setting.
    if (!(await getSettingBool('store_open'))) {
      return { ok: false, error: 'The store is currently closed. Please try again later.' };
    }

    // Only COD is supported in this phase; reject anything else explicitly.
    if (paymentMethod !== 'cod') {
      return { ok: false, error: 'Only Cash on Delivery is available right now.' };
    }

    // Recompute the cart from the database — this is the authoritative total.
    const summary = await priceCart(items);
    if (summary.lines.length === 0) {
      return { ok: false, error: 'Your cart is empty or those items are no longer available.' };
    }
    if (!summary.meetsMinOrder) {
      return {
        ok: false,
        error: `Minimum order is ${summary.currencySymbol}${summary.minOrderValue}.`,
      };
    }

    // Make sure the address exists AND belongs to this user.
    const address = await getAddressForUser(userId, addressId);
    if (!address) {
      return { ok: false, error: 'Please choose a valid delivery address.' };
    }

    // Snapshot the address into the order so it can't change after purchase.
    const snapshot: AddressSnapshot = {
      label: address.label,
      address_text: address.address_text,
      lat: address.lat,
      lng: address.lng,
    };

    const orderId = await createOrder({ userId, summary, address: snapshot, paymentMethod });

    // The catalog stock changed, so refresh the storefront.
    revalidatePath('/');
    return { ok: true, orderId };
  } catch (error) {
    // Surface a friendly message (e.g. the out-of-stock race from createOrder).
    const message = error instanceof Error ? error.message : 'Could not place the order.';
    return { ok: false, error: message };
  }
}

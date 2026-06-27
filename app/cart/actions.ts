'use server';

/**
 * app/cart/actions.ts
 *
 * SERVER ACTIONS for the cart and checkout flow. Per CLAUDE.md, every write runs
 * on the server and totals are recomputed here from the DB — the client only
 * says WHICH products and HOW MANY. This file now also enforces login, the
 * delivery-radius geofence, and online payment verification.
 *
 *   priceCartAction     - re-price a cart for display (cart + checkout).
 *   createAddressAction - save a delivery address (geocoded for the geofence).
 *   placeOrderAction    - the purchase: re-price, validate, geofence, COD or Razorpay.
 *   verifyPaymentAction - mark an online order paid ONLY after verifying signature.
 */

import { revalidatePath } from 'next/cache';

import { priceCart, type CartItem } from '@/lib/cart';
import { requireUserId } from '@/lib/user';
import { getCurrentUser } from '@/lib/session';
import { createAddress, getAddressForUser } from '@/lib/addresses';
import {
  createOrder,
  markOrderPaid,
  getOrderPaymentInfo,
  getReorderItems,
  type AddressSnapshot,
} from '@/lib/orders';
import { getSettingBool, getSetting } from '@/lib/settings';
import { checkDeliveryArea } from '@/lib/geo';
import { geocodeAddress } from '@/lib/olamaps';
import {
  isRazorpayConfigured,
  getRazorpayKeyId,
  createRazorpayOrder,
  verifyPaymentSignature,
} from '@/lib/razorpay';

// Re-price the given cart items on the server and return the full summary.
// An optional coupon code is validated server-side inside priceCart.
export async function priceCartAction(items: CartItem[], couponCode?: string | null) {
  return priceCart(items, couponCode);
}

// Re-add a past order's items to the cart ("Reorder"). Returns the product
// ids + quantities for the LOGGED-IN user's own order; the client merges them
// into the cart and the cart re-prices from scratch.
export async function getReorderItemsAction(
  orderId: number,
): Promise<{ ok: boolean; items?: CartItem[]; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Please log in.' };
  const items = await getReorderItems(orderId, String(user.id));
  if (items.length === 0) return { ok: false, error: 'Nothing from this order can be reordered.' };
  return { ok: true, items };
}

/**
 * Save a new delivery address. We capture coordinates so the geofence can check
 * it: either the browser supplied exact lat/lng ("use my location"), or we try
 * to geocode the typed address via Ola Maps. Coordinates may end up null (no key
 * and no geolocation) — checkout then asks for a precise location before ordering.
 */
export async function createAddressAction(form: FormData): Promise<void> {
  const userId = await requireUserId();

  const address_text = (form.get('address_text') ?? '').toString().trim();
  if (!address_text) throw new Error('Address is required.');

  // Prefer exact coordinates from the browser; otherwise geocode the text.
  let lat = parseCoord(form.get('lat'));
  let lng = parseCoord(form.get('lng'));
  if (lat === null || lng === null) {
    const geocoded = await geocodeAddress(address_text);
    if (geocoded) {
      lat = geocoded.lat;
      lng = geocoded.lng;
    }
  }

  await createAddress(userId, {
    label: (form.get('label') ?? '').toString().trim() || null,
    address_text,
    lat,
    lng,
    is_default: form.get('is_default') !== null,
  });

  revalidatePath('/checkout');
}

// Parse a form coordinate value into a number, or null if blank/invalid.
function parseCoord(value: FormDataEntryValue | null): number | null {
  if (value === null) return null;
  const n = Number(value.toString());
  return Number.isFinite(n) && n !== 0 ? n : null;
}

// What the client gets back from placing an order. COD finishes immediately;
// Razorpay returns the details the browser needs to open the payment popup.
export type PlaceOrderResult =
  | { ok: true; mode: 'cod'; orderId: number }
  | {
      ok: true;
      mode: 'razorpay';
      orderId: number;
      razorpay: {
        orderId: string;
        keyId: string;
        amountPaise: number;
        currency: string;
        name: string;
        prefill: { contact?: string; email?: string };
      };
    }
  | { ok: false; error: string; needsLogin?: boolean };

/**
 * Place an order. Re-derives EVERYTHING server-side:
 *   1. Require login.            4. Enforce non-empty cart + minimum order.
 *   2. Refuse if store closed.   5. Confirm address ownership.
 *   3. Re-price from DB.         6. GEOFENCE: must be within delivery radius.
 * Then either confirm COD, or create a Razorpay order to be paid + verified.
 */
export async function placeOrderAction(
  items: CartItem[],
  addressId: number,
  paymentMethod: string,
  couponCode?: string | null,
): Promise<PlaceOrderResult> {
  // 1) Must be logged in (signal the client to redirect to /login if not).
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Please log in to place your order.', needsLogin: true };
  const userId = String(user.id);

  try {
    // 2) Store open?
    if (!(await getSettingBool('store_open'))) {
      return { ok: false, error: 'The store is currently closed. Please try again later.' };
    }

    // Validate the payment method up front.
    if (paymentMethod !== 'cod' && paymentMethod !== 'razorpay') {
      return { ok: false, error: 'Unsupported payment method.' };
    }
    if (paymentMethod === 'razorpay' && !isRazorpayConfigured()) {
      return { ok: false, error: 'Online payment is unavailable. Please choose Cash on Delivery.' };
    }

    // 3) Authoritative re-price from the DB (coupon re-validated server-side).
    const summary = await priceCart(items, couponCode);
    if (summary.lines.length === 0) {
      return { ok: false, error: 'Your cart is empty or those items are no longer available.' };
    }
    // 4) Minimum order value (from settings).
    if (!summary.meetsMinOrder) {
      return { ok: false, error: `Minimum order is ${summary.currencySymbol}${summary.minOrderValue}.` };
    }

    // 5) Address must exist and belong to this user.
    const address = await getAddressForUser(userId, addressId);
    if (!address) return { ok: false, error: 'Please choose a valid delivery address.' };

    // 6) GEOFENCE — recomputed on the server from settings + address coords.
    const area = await checkDeliveryArea(address.lat, address.lng);
    if (!area.serviceable) {
      if (area.reason === 'no_address_location') {
        return { ok: false, error: 'We need a precise location for this address. Edit it and use “Use my location”.' };
      }
      return { ok: false, error: "Sorry, we don't deliver here yet." };
    }

    // Snapshot the address into the order so it can't change after purchase.
    const snapshot: AddressSnapshot = {
      label: address.label,
      address_text: address.address_text,
      lat: address.lat,
      lng: address.lng,
    };

    // --- Cash on Delivery: confirm the order right away. ---
    if (paymentMethod === 'cod') {
      const orderId = await createOrder({ userId, summary, address: snapshot, paymentMethod });
      revalidatePath('/');
      return { ok: true, mode: 'cod', orderId };
    }

    // --- Razorpay: create the DB order (awaiting_payment) + a Razorpay order. ---
    // We register the SERVER total with Razorpay, never a client amount.
    const rzpOrderId = await createRazorpayOrder(summary.total, `order_${Date.now()}`);
    const orderId = await createOrder({
      userId,
      summary,
      address: snapshot,
      paymentMethod,
      razorpayOrderId: rzpOrderId,
    });
    revalidatePath('/');

    const storeName = await getSetting('store_name');
    return {
      ok: true,
      mode: 'razorpay',
      orderId,
      razorpay: {
        orderId: rzpOrderId,
        keyId: getRazorpayKeyId(),
        amountPaise: Math.round(summary.total * 100),
        currency: 'INR',
        name: storeName,
        prefill: { contact: user.phone ?? undefined, email: user.email ?? undefined },
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not place the order.';
    return { ok: false, error: message };
  }
}

// Result of verifying an online payment.
export interface VerifyPaymentResult {
  ok: boolean;
  orderId?: number;
  error?: string;
}

/**
 * Verify a Razorpay payment and mark the order paid — the security-critical step.
 * We recompute the signature with our secret; ONLY a valid signature confirms the
 * order. The client's claim of success is never trusted on its own.
 */
export async function verifyPaymentAction(
  orderId: number,
  razorpayPaymentId: string,
  razorpayOrderId: string,
  signature: string,
): Promise<VerifyPaymentResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Please log in.' };
  const userId = String(user.id);

  // The order must exist, belong to the user, and match the Razorpay order id.
  const info = await getOrderPaymentInfo(orderId, userId);
  if (!info || info.razorpay_order_id !== razorpayOrderId) {
    return { ok: false, error: 'Order not found for this payment.' };
  }
  // Idempotent: if already verified, just succeed.
  if (info.payment_status === 'paid') return { ok: true, orderId };

  // The actual cryptographic check against our key secret.
  const valid = verifyPaymentSignature({
    razorpayOrderId,
    razorpayPaymentId,
    signature,
  });
  if (!valid) return { ok: false, error: 'Payment verification failed.' };

  const updated = await markOrderPaid(orderId, userId, razorpayPaymentId);
  if (!updated) return { ok: false, error: 'Could not confirm the order.' };

  revalidatePath('/');
  return { ok: true, orderId };
}

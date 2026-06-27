/**
 * lib/razorpay.ts
 *
 * Razorpay online payments (UPI/cards). Two server-side jobs:
 *   1. createRazorpayOrder — register the amount with Razorpay and get an order id
 *      the browser checkout uses.
 *   2. verifyPaymentSignature — after the customer pays, CHECK Razorpay's signature
 *      with our secret. Only a valid signature proves the payment is real, so we
 *      mark the order paid only then (never trust the client's "success").
 *
 * Keys come from env via config. The publishable key id is safe to send to the
 * browser; the key SECRET never leaves the server.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import { config, features } from './config';

// Is online payment usable? (Both keys present.) The checkout uses this to decide
// whether to offer Razorpay or fall back to COD-only.
export function isRazorpayConfigured(): boolean {
  return features.razorpay;
}

// The publishable key id the browser checkout needs (NOT the secret).
export function getRazorpayKeyId(): string {
  return config.razorpay.keyId;
}

/**
 * Create a Razorpay order for a given rupee amount.
 *
 * @param amountRupees the total to charge (we convert to paise; Razorpay works in
 *                     the smallest currency unit).
 * @param receipt      our own reference (e.g. "order_42") for reconciliation.
 * @returns the Razorpay order id.
 */
export async function createRazorpayOrder(
  amountRupees: number,
  receipt: string,
): Promise<string> {
  if (!isRazorpayConfigured()) {
    throw new Error('Razorpay is not configured.');
  }

  // HTTP Basic auth with keyId:keySecret.
  const auth = Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString('base64');

  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount: Math.round(amountRupees * 100), // rupees → paise
      currency: 'INR',
      receipt,
    }),
  });

  if (!res.ok) {
    throw new Error('Could not create the payment order. Please try again.');
  }
  const data = (await res.json()) as { id: string };
  return data.id;
}

/**
 * Verify the signature Razorpay returns to the browser after a payment.
 *
 * Razorpay signs `${razorpay_order_id}|${razorpay_payment_id}` with our key
 * secret (HMAC-SHA256). We recompute it and compare in constant time; a match
 * means the payment is genuine and untampered.
 */
export function verifyPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  signature: string;
}): boolean {
  if (!isRazorpayConfigured()) return false;

  const expected = createHmac('sha256', config.razorpay.keySecret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest('hex');

  // Constant-time compare to avoid leaking info via timing. Lengths must match
  // for timingSafeEqual, so guard that first.
  const a = Buffer.from(expected);
  const b = Buffer.from(params.signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

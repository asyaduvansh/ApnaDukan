/**
 * lib/coupons.ts
 *
 * Data-access + validation for discount COUPONS. The owner manages codes from
 * the admin panel; the customer types one at the cart. Crucially, a coupon's
 * discount is always (re)computed and (re)validated on the SERVER — the client
 * never decides how much to take off.
 */

import { query, queryOne } from './db';

export type CouponType = 'flat' | 'percent';

export interface Coupon {
  id: number;
  code: string;
  type: CouponType;
  value: number;
  min_order: number;
  is_active: boolean;
  expiry: string | null; // ISO string, or null = never expires
}

// Raw row (NUMERIC as strings, expiry as Date|null).
interface CouponRow {
  id: number;
  code: string;
  type: CouponType;
  value: string;
  min_order: string;
  is_active: boolean;
  expiry: Date | null;
}

function mapCoupon(row: CouponRow): Coupon {
  return {
    id: row.id,
    code: row.code,
    type: row.type,
    value: Number(row.value),
    min_order: Number(row.min_order),
    is_active: row.is_active,
    expiry: row.expiry ? row.expiry.toISOString() : null,
  };
}

// Normalise codes to uppercase so "save10" and "SAVE10" are the same coupon.
export function normaliseCode(code: string): string {
  return code.trim().toUpperCase();
}

const COUPON_COLUMNS = 'id, code, type, value, min_order, is_active, expiry';

// List all coupons for the admin panel (newest first).
export async function getCoupons(): Promise<Coupon[]> {
  const rows = await query<CouponRow>(
    `SELECT ${COUPON_COLUMNS} FROM coupons ORDER BY created_at DESC`,
  );
  return rows.map(mapCoupon);
}

// Look up a single coupon by its code (case-insensitive).
export async function getCouponByCode(code: string): Promise<Coupon | null> {
  const row = await queryOne<CouponRow>(
    `SELECT ${COUPON_COLUMNS} FROM coupons WHERE code = $1`,
    [normaliseCode(code)],
  );
  return row ? mapCoupon(row) : null;
}

// Create a coupon (admin).
export async function createCoupon(input: {
  code: string;
  type: CouponType;
  value: number;
  min_order: number;
  expiry: string | null;
}): Promise<void> {
  await query(
    `INSERT INTO coupons (code, type, value, min_order, expiry)
       VALUES ($1, $2, $3, $4, $5)`,
    [normaliseCode(input.code), input.type, input.value, input.min_order, input.expiry],
  );
}

// Toggle a coupon on/off, or delete it (admin).
export async function setCouponActive(id: number, active: boolean): Promise<void> {
  await query('UPDATE coupons SET is_active = $2 WHERE id = $1', [id, active]);
}
export async function deleteCoupon(id: number): Promise<void> {
  await query('DELETE FROM coupons WHERE id = $1', [id]);
}

// The outcome of validating a coupon against a given subtotal.
export interface CouponValidation {
  ok: boolean;
  discount: number; // amount to subtract (0 when invalid)
  code: string | null; // the valid code (normalised), or null
  error: string | null; // why it was rejected, for the UI
}

/**
 * Validate a coupon code against an item subtotal and return the discount.
 *
 * Checks: exists, active, not expired, subtotal meets min_order. The discount is
 * computed from the coupon type and never exceeds the subtotal. This is THE
 * authority used by both the cart preview and order placement.
 */
export async function validateCoupon(
  code: string,
  subtotal: number,
): Promise<CouponValidation> {
  const fail = (error: string): CouponValidation => ({ ok: false, discount: 0, code: null, error });

  const coupon = await getCouponByCode(code);
  if (!coupon || !coupon.is_active) return fail('Invalid coupon code.');
  if (coupon.expiry && new Date(coupon.expiry).getTime() < Date.now()) {
    return fail('This coupon has expired.');
  }
  if (subtotal < coupon.min_order) {
    return fail(`Spend at least ${coupon.min_order} to use this coupon.`);
  }

  // Compute the discount, capped so it can never exceed the subtotal.
  const raw = coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  const discount = Math.min(Math.round(raw * 100) / 100, subtotal);

  return { ok: true, discount, code: coupon.code, error: null };
}

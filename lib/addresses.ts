/**
 * lib/addresses.ts
 *
 * Data-access layer for saved delivery ADDRESSES. All address SQL lives here.
 * Every function is scoped by user_id so one customer can never see or use
 * another customer's address.
 */

import { query, queryOne } from './db';

export interface Address {
  id: number;
  user_id: string;
  label: string | null;
  address_text: string;
  lat: number | null;
  lng: number | null;
  is_default: boolean;
}

// Raw row (NUMERIC lat/lng arrive as strings); the mapper tidies them up.
interface AddressRow {
  id: number;
  user_id: string;
  label: string | null;
  address_text: string;
  lat: string | null;
  lng: string | null;
  is_default: boolean;
}

function mapAddress(row: AddressRow): Address {
  return {
    id: row.id,
    user_id: row.user_id,
    label: row.label,
    address_text: row.address_text,
    lat: row.lat === null ? null : Number(row.lat),
    lng: row.lng === null ? null : Number(row.lng),
    is_default: row.is_default,
  };
}

// List a user's saved addresses, default one first, then newest.
export async function getAddresses(userId: string): Promise<Address[]> {
  const rows = await query<AddressRow>(
    `SELECT id, user_id, label, address_text, lat, lng, is_default
       FROM addresses
      WHERE user_id = $1
      ORDER BY is_default DESC, created_at DESC`,
    [userId],
  );
  return rows.map(mapAddress);
}

// Fetch a single address, but ONLY if it belongs to this user (ownership check
// baked into the query so checkout can't be tricked into using someone else's).
export async function getAddressForUser(
  userId: string,
  id: number,
): Promise<Address | null> {
  const row = await queryOne<AddressRow>(
    `SELECT id, user_id, label, address_text, lat, lng, is_default
       FROM addresses WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
  return row ? mapAddress(row) : null;
}

/**
 * Save a new address for a user. If it's marked default (or it's their first
 * address), we clear the default flag on their other addresses so exactly one
 * stays the default.
 */
export async function createAddress(
  userId: string,
  input: {
    label?: string | null;
    address_text: string;
    lat?: number | null;
    lng?: number | null;
    is_default?: boolean;
  },
): Promise<Address> {
  // A user's very first address should automatically become their default.
  const existing = await getAddresses(userId);
  const makeDefault = input.is_default || existing.length === 0;

  if (makeDefault) {
    await query('UPDATE addresses SET is_default = FALSE WHERE user_id = $1', [userId]);
  }

  const row = await queryOne<AddressRow>(
    `INSERT INTO addresses (user_id, label, address_text, lat, lng, is_default)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, user_id, label, address_text, lat, lng, is_default`,
    [
      userId,
      input.label ?? null,
      input.address_text,
      input.lat ?? null,
      input.lng ?? null,
      makeDefault,
    ],
  );
  return mapAddress(row!);
}

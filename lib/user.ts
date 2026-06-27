/**
 * lib/user.ts
 *
 * TEMPORARY guest identity. Real login (phone / Google) is Phase 7; until then
 * we still need a stable "who is this customer" id so saved addresses and orders
 * belong to someone.
 *
 * We store a random id in an `ad_uid` cookie. The same browser keeps the same id
 * across visits, so its addresses and order history persist. When real auth
 * lands, these helpers get swapped for the authenticated user's id and nothing
 * else in the app has to change (orders/addresses already key on a TEXT user_id).
 */

import { cookies } from 'next/headers';
import { randomUUID } from 'node:crypto';

// Cookie name + lifetime kept here as constants (not magic strings scattered around).
const USER_COOKIE = 'ad_uid';
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Read the current guest id WITHOUT creating one. Use this in server components
 * (which are only allowed to READ cookies) — e.g. to list a user's addresses.
 * Returns null when the visitor has no id yet (brand-new browser).
 */
export function getUserId(): string | null {
  return cookies().get(USER_COOKIE)?.value ?? null;
}

/**
 * Read the guest id, creating and persisting one if it doesn't exist yet.
 *
 * Setting a cookie is only allowed inside a SERVER ACTION or route handler, so
 * call this from those (e.g. when saving an address or placing an order), never
 * during a plain server-component render.
 */
export function getOrCreateUserId(): string {
  const store = cookies();
  const existing = store.get(USER_COOKIE)?.value;
  if (existing) return existing;

  const id = randomUUID();
  store.set(USER_COOKIE, id, {
    httpOnly: true, // not readable by client JS — it's an identity token
    sameSite: 'lax',
    maxAge: ONE_YEAR_SECONDS,
    path: '/',
  });
  return id;
}

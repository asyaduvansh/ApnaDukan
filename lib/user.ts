/**
 * lib/user.ts
 *
 * Identity helpers used by addresses/orders. These now resolve to the LOGGED-IN
 * user (Phase 7 auth) instead of the old guest cookie.
 *
 * orders.user_id / addresses.user_id are TEXT columns, so we return the user's
 * id as a string. Existing data created under the old guest scheme simply won't
 * match a logged-in id — acceptable, since ordering now requires login.
 */

import { getCurrentUserId } from './session';

// The current user's id as a string (for the TEXT user_id columns), or null when
// nobody is logged in. Safe in server components (read-only).
export async function getUserId(): Promise<string | null> {
  const id = await getCurrentUserId();
  return id === null ? null : String(id);
}

/**
 * Like getUserId, but throws when the visitor isn't logged in. Use this in
 * server actions that must not run for anonymous users (saving an address,
 * placing an order). The caller turns the throw into a friendly error.
 */
export async function requireUserId(): Promise<string> {
  const id = await getUserId();
  if (id === null) throw new Error('Please log in to continue.');
  return id;
}

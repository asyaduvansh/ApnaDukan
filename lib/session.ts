/**
 * lib/session.ts
 *
 * Login SESSIONS. When a user proves who they are (phone OTP or Google), we mint
 * a random session token, store it in the `sessions` table, and put it in an
 * httpOnly cookie. Reading the cookie + joining the table tells us who is logged
 * in; deleting the row logs them out.
 *
 * We keep sessions in the DB (not just a signed cookie) so they can be expired or
 * revoked, and so the cookie itself carries no user data.
 */

import { cookies } from 'next/headers';
import { randomBytes } from 'node:crypto';
import { query, queryOne } from './db';
import { getUserById, type User } from './users';

const SESSION_COOKIE = 'ad_session';
const SESSION_DAYS = 30;

/**
 * Create a session for a user and set the cookie. Call this from a server action
 * or route handler (only those may set cookies), right after verifying identity.
 */
export async function createSession(userId: number): Promise<void> {
  const token = randomBytes(32).toString('hex'); // unguessable session id
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await query(
    'INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)',
    [token, userId, expiresAt],
  );

  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true, // not readable by client JS
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    expires: expiresAt,
    path: '/',
  });
}

/**
 * Who is logged in right now? Reads the session cookie, looks up a NON-expired
 * session, and returns the user — or null if nobody is logged in. Safe to call
 * from server components (it only reads the cookie).
 */
export async function getCurrentUser(): Promise<User | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const row = await queryOne<{ user_id: number }>(
    'SELECT user_id FROM sessions WHERE token = $1 AND expires_at > NOW()',
    [token],
  );
  if (!row) return null;

  return getUserById(row.user_id);
}

// Convenience: the current user's numeric id, or null. (Most callers want this.)
export async function getCurrentUserId(): Promise<number | null> {
  const user = await getCurrentUser();
  return user?.id ?? null;
}

/**
 * Log the user out: delete the session row and clear the cookie. Call from a
 * server action or route handler.
 */
export async function destroySession(): Promise<void> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) {
    await query('DELETE FROM sessions WHERE token = $1', [token]);
  }
  cookies().delete(SESSION_COOKIE);
}

/**
 * lib/admin.ts
 *
 * Decides who may use the ADMIN panel. Admin access = (1) being logged in AND
 * (2) being on the owner's allowlist (ADMIN_PHONES / ADMIN_EMAILS in the env).
 *
 * The allowlist is config-driven (lib/config), so the shop owner names admins
 * from the environment without touching code. If NO admins are configured, the
 * panel is locked for everyone — secure by default, with an instructive message.
 */

import { redirect } from 'next/navigation';
import { config } from './config';
import { digitsOnly } from './format';
import { getCurrentUser } from './session';
import type { User } from './users';

// Pre-normalise the allowlists once: phones to digits-only (the same form we
// store users' phones in), emails to lowercase.
const ADMIN_PHONES = new Set(config.admin.phones.map((p) => digitsOnly(p)).filter(Boolean));
const ADMIN_EMAILS = new Set(config.admin.emails.map((e) => e.toLowerCase()));

// Has the owner configured ANY admin yet? Used to show a helpful "not configured"
// message instead of a generic "access denied" on first setup.
export function isAdminConfigured(): boolean {
  return ADMIN_PHONES.size > 0 || ADMIN_EMAILS.size > 0;
}

// Is this (logged-in) user an admin? Matches on phone OR email.
export function isAdminUser(user: User | null): boolean {
  if (!user) return false;
  if (user.phone && ADMIN_PHONES.has(user.phone)) return true;
  if (user.email && ADMIN_EMAILS.has(user.email.toLowerCase())) return true;
  return false;
}

// The current user IF they are an admin, else null. Safe in server components.
export async function getCurrentAdmin(): Promise<User | null> {
  const user = await getCurrentUser();
  return isAdminUser(user) ? user : null;
}

/**
 * Guard for admin SERVER ACTIONS: throws unless the caller is an admin. This is
 * the real security boundary (hiding the UI isn't enough) — every admin write
 * calls this first.
 */
export async function requireAdmin(): Promise<User> {
  const admin = await getCurrentAdmin();
  if (!admin) throw new Error('Admin access required.');
  return admin;
}

/**
 * Guard for admin PAGES — call it as the FIRST line of every admin page, before
 * any data is loaded.
 *
 * Why per-page (not just the layout): in the App Router a layout cannot stop its
 * child page from rendering/fetching, so a layout-only check would still leak
 * data. Calling this first makes the page REDIRECT (which aborts the response)
 * before it touches the database.
 *
 *   - not logged in           → /login (then back to /admin)
 *   - logged in but not admin → /admin-denied (a friendly notice page)
 */
export async function assertAdminAccess(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/admin');
  if (!isAdminUser(user)) redirect('/admin-denied');
  return user;
}

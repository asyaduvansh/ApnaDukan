/**
 * lib/users.ts
 *
 * Data-access layer for registered USERS. A person can sign in by phone (OTP) or
 * Google; either way they end up as one row here. All user SQL lives in this file.
 */

import { query, queryOne } from './db';

export interface User {
  id: number;
  name: string | null;
  phone: string | null;
  email: string | null;
  google_sub: string | null;
}

const USER_COLUMNS = 'id, name, phone, email, google_sub';

// Fetch a user by primary key (used when resolving the logged-in session).
export async function getUserById(id: number): Promise<User | null> {
  return queryOne<User>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
}

/**
 * Find the user with this phone number, creating one if they're new. This is how
 * phone-OTP login maps a verified number to a (possibly brand-new) account.
 */
export async function findOrCreateByPhone(phone: string): Promise<User> {
  const existing = await queryOne<User>(
    `SELECT ${USER_COLUMNS} FROM users WHERE phone = $1`,
    [phone],
  );
  if (existing) return existing;

  const created = await queryOne<User>(
    `INSERT INTO users (phone) VALUES ($1) RETURNING ${USER_COLUMNS}`,
    [phone],
  );
  return created!;
}

/**
 * Find or create the user behind a verified Google account.
 *
 * We match first on Google's stable id ("sub"); if that's new but the email
 * already belongs to a phone-only account, we link Google to that same account
 * so the customer doesn't end up with duplicates.
 */
export async function findOrCreateByGoogle(input: {
  sub: string;
  email: string | null;
  name: string | null;
}): Promise<User> {
  // 1) Already linked by Google id?
  const bySub = await queryOne<User>(
    `SELECT ${USER_COLUMNS} FROM users WHERE google_sub = $1`,
    [input.sub],
  );
  if (bySub) return bySub;

  // 2) Same email as an existing account? Link Google onto it.
  if (input.email) {
    const byEmail = await queryOne<User>(
      `SELECT ${USER_COLUMNS} FROM users WHERE email = $1`,
      [input.email],
    );
    if (byEmail) {
      const linked = await queryOne<User>(
        `UPDATE users SET google_sub = $2, name = COALESCE(name, $3)
           WHERE id = $1 RETURNING ${USER_COLUMNS}`,
        [byEmail.id, input.sub, input.name],
      );
      return linked!;
    }
  }

  // 3) Brand-new account.
  const created = await queryOne<User>(
    `INSERT INTO users (google_sub, email, name)
       VALUES ($1, $2, $3) RETURNING ${USER_COLUMNS}`,
    [input.sub, input.email, input.name],
  );
  return created!;
}

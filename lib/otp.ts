/**
 * lib/otp.ts
 *
 * One-time passwords for phone login. We generate a short numeric code, store
 * only its HASH (never the raw code), and let the user prove their number by
 * entering it. Codes are short-lived and single-use.
 */

import { createHash, randomInt } from 'node:crypto';
import { query, queryOne } from './db';

const CODE_TTL_MINUTES = 5; // how long a code stays valid
const MAX_ATTEMPTS = 5; // guard against brute-forcing a code

// Hash a code together with its phone number so a stolen hash can't be reused
// for a different number. (A dedicated OTP table + short TTL makes sha256 fine.)
function hashCode(phone: string, code: string): string {
  return createHash('sha256').update(`${phone}:${code}`).digest('hex');
}

/**
 * Create a fresh OTP for a phone number and return the raw code.
 *
 * The caller is responsible for DELIVERING the code (via SMS, or revealing it in
 * dev mode). We only persist the hash + expiry here.
 */
export async function createOtp(phone: string): Promise<string> {
  // Six-digit code, zero-padded (e.g. "004217").
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);

  await query(
    'INSERT INTO phone_otps (phone, code_hash, expires_at) VALUES ($1, $2, $3)',
    [phone, hashCode(phone, code), expiresAt],
  );
  return code;
}

/**
 * Verify a code for a phone. Returns true only if the most recent code for that
 * number is unexpired, unused, under the attempt limit, and matches. On success
 * the code is marked consumed so it can't be reused.
 */
export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  // Look at the newest outstanding code for this number.
  const row = await queryOne<{ id: number; code_hash: string; attempts: number }>(
    `SELECT id, code_hash, attempts
       FROM phone_otps
      WHERE phone = $1 AND consumed = FALSE AND expires_at > NOW()
      ORDER BY created_at DESC
      LIMIT 1`,
    [phone],
  );
  if (!row) return false; // no valid code outstanding
  if (row.attempts >= MAX_ATTEMPTS) return false; // too many tries

  // Always record the attempt first (so guessing burns the budget).
  await query('UPDATE phone_otps SET attempts = attempts + 1 WHERE id = $1', [row.id]);

  const matches = row.code_hash === hashCode(phone, code);
  if (!matches) return false;

  // Correct: consume it so it can't be used again.
  await query('UPDATE phone_otps SET consumed = TRUE WHERE id = $1', [row.id]);
  return true;
}

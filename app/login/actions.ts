'use server';

/**
 * app/login/actions.ts
 *
 * Server actions for PHONE-OTP login. Two steps:
 *   1) requestOtpAction — make a code for the number and "send" it.
 *   2) verifyOtpAction  — check the code, then create/find the user and log in.
 *
 * Google login is handled separately by the /api/auth/google/* route handlers.
 */

import { createOtp, verifyOtp } from '@/lib/otp';
import { sendOtpSms, isDevOtpMode } from '@/lib/sms';
import { findOrCreateByPhone } from '@/lib/users';
import { createSession } from '@/lib/session';
import { digitsOnly } from '@/lib/format';

// Normalise a typed phone into a consistent digits-only key so the same number
// always maps to the same account regardless of spaces / "+" formatting.
function normalisePhone(raw: string): string {
  return digitsOnly(raw);
}

export interface RequestOtpResult {
  ok: boolean;
  error?: string;
  // In dev mode (no SMS provider) we return the code so the UI can show it.
  devCode?: string;
}

// Step 1: generate and deliver an OTP for the given phone number.
export async function requestOtpAction(rawPhone: string): Promise<RequestOtpResult> {
  const phone = normalisePhone(rawPhone);
  if (phone.length < 10) {
    return { ok: false, error: 'Enter a valid phone number.' };
  }

  const code = await createOtp(phone);
  await sendOtpSms(phone, code);

  // Reveal the code to the browser ONLY in dev mode (so testing works without SMS).
  return { ok: true, devCode: isDevOtpMode ? code : undefined };
}

export interface VerifyOtpResult {
  ok: boolean;
  error?: string;
}

// Step 2: verify the OTP; on success find/create the user and start a session.
export async function verifyOtpAction(
  rawPhone: string,
  code: string,
): Promise<VerifyOtpResult> {
  const phone = normalisePhone(rawPhone);

  const valid = await verifyOtp(phone, code.trim());
  if (!valid) {
    return { ok: false, error: 'Incorrect or expired code. Please try again.' };
  }

  // The number is proven — map it to an account and log them in.
  const user = await findOrCreateByPhone(phone);
  await createSession(user.id);
  return { ok: true };
}

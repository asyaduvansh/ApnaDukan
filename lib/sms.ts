/**
 * lib/sms.ts
 *
 * Sends the OTP to the customer. SMS gateways differ per country/provider and
 * cost money, so this is the single pluggable seam: wire your provider here.
 *
 * Until a provider is configured (config.smsConfigured === false), the app runs
 * in DEV OTP MODE — we log the code and the login screen shows it on-screen so
 * the flow is fully testable without paying for texts. `isDevOtpMode` lets the
 * login action decide whether to reveal the code to the browser.
 */

import { config } from './config';

// True when no real SMS provider is set up — we then surface the code in the UI.
export const isDevOtpMode = !config.smsConfigured;

/**
 * Deliver an OTP code to a phone number.
 *
 * In dev mode we just log it. In a real deployment (smsConfigured = true) this is
 * where you'd call Twilio / MSG91 / etc. — using keys read from env via config,
 * never hardcoded.
 */
export async function sendOtpSms(phone: string, code: string): Promise<void> {
  if (isDevOtpMode) {
    // eslint-disable-next-line no-console
    console.log(`[DEV OTP] code for ${phone} is ${code}`);
    return;
  }

  // TODO: integrate a real SMS provider here, e.g.:
  //   await fetch(providerUrl, { method: 'POST', headers: { Authorization: ... }, body: ... });
  // For now, fail loudly so a misconfigured "production" doesn't silently drop OTPs.
  throw new Error('SMS provider is marked configured but no integration is wired up yet.');
}

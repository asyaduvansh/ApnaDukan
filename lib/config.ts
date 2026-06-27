/**
 * lib/config.ts
 *
 * TECHNICAL configuration layer (Layer 2 of our two-layer config system).
 *
 * This file is the ONLY place we read environment variables / secrets from. It
 * exposes them as a typed object so the rest of the app never touches
 * `process.env` directly and never hardcodes a key, URL, or port.
 *
 * Rule of thumb:
 *   - BUSINESS values the shop owner changes (prices, radius, phone numbers,
 *     banner text...) live in the `settings` DATABASE table, read via
 *     `lib/settings.ts`. They are NOT here.
 *   - TECHNICAL values (secret keys, connection strings, build-time constants)
 *     live here and come from `.env`. They are NEVER pasted into code.
 *
 * See CLAUDE.md → "Dynamic / config-driven" for the full rule.
 */

// Small helper: read a REQUIRED env var and fail loudly if it is missing.
// Failing fast at startup is better than getting a confusing error later.
//
// EXCEPTION: during `next build` there is no runtime environment (no DB URL,
// no secrets), but Next still imports this module to analyse routes. The value
// isn't actually USED at build time, so we return '' instead of throwing — that
// keeps `next build` working while still failing fast at real runtime.
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    if (process.env.NEXT_PHASE === 'phase-production-build') return '';
    throw new Error(
      `Missing required environment variable "${name}". ` +
        `Add it to your .env file (see .env.example).`,
    );
  }
  return value;
}

// Small helper: read an OPTIONAL env var, returning a fallback when it is unset.
// Used for non-secret technical values that have a sensible default.
function optionalEnv(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim() !== '' ? value : fallback;
}

// Small helper: read a COMMA-SEPARATED env var into a trimmed, non-empty list.
// Used for the admin allowlists (ADMIN_PHONES / ADMIN_EMAILS).
function listEnv(name: string): string[] {
  return optionalEnv(name, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * The single, typed config object for the whole app.
 *
 * NOTE: secret keys (Razorpay, Ola Maps) are intentionally read with
 * `optionalEnv('')` for now so the foundation can boot without them. Later
 * phases that actually USE these keys should switch them to `requireEnv` (or
 * validate at the point of use) so the app fails loudly if they are missing.
 */
export const config = {
  // Which environment we are running in. Drives logging, error detail, etc.
  nodeEnv: optionalEnv('NODE_ENV', 'development'),
  isProduction: process.env.NODE_ENV === 'production',

  // Database — the connection string Postgres expects. Required: the app is
  // useless without a database, so we fail fast if it is missing.
  databaseUrl: requireEnv('DATABASE_URL'),

  // Public base URL of the app (used for absolute links, payment callbacks...).
  appUrl: optionalEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000'),

  // Razorpay payment keys. Used in a later phase; optional for the foundation.
  razorpay: {
    keyId: optionalEnv('RAZORPAY_KEY_ID', ''),
    keySecret: optionalEnv('RAZORPAY_KEY_SECRET', ''),
  },

  // Ola Maps key for the delivery-radius geofence (geocoding addresses).
  olaMaps: {
    apiKey: optionalEnv('OLA_MAPS_API_KEY', ''),
  },

  // Google OAuth credentials for "Sign in with Google". Optional: when unset,
  // the Google button is shown disabled and only phone login is offered.
  google: {
    clientId: optionalEnv('GOOGLE_CLIENT_ID', ''),
    clientSecret: optionalEnv('GOOGLE_CLIENT_SECRET', ''),
  },

  // Whether a real SMS gateway is wired up. When false we run in DEV OTP mode
  // (the login code is surfaced on screen instead of being texted).
  smsConfigured: optionalEnv('SMS_PROVIDER_CONFIGURED', 'false') === 'true',

  // Who is allowed into the admin panel. A logged-in user counts as an admin if
  // their phone is in ADMIN_PHONES or their (Google) email is in ADMIN_EMAILS.
  // This is config-driven so the owner designates admins from the environment,
  // with no code change — and the panel stays locked until at least one is set.
  admin: {
    phones: listEnv('ADMIN_PHONES'),
    emails: listEnv('ADMIN_EMAILS'),
  },

  // Order-status notifications. `provider` chooses HOW we notify the customer:
  //   ''               → disabled (skip silently — the default).
  //   'log'            → just log the message (handy in dev).
  //   'whatsapp_cloud' → Meta WhatsApp Cloud API (needs the token + phone id).
  // The seam is pluggable (lib/notify.ts), so new providers slot in without
  // touching callers. Missing keys → we skip, never crash.
  notify: {
    provider: optionalEnv('NOTIFY_PROVIDER', ''),
    whatsapp: {
      token: optionalEnv('WHATSAPP_TOKEN', ''),
      phoneId: optionalEnv('WHATSAPP_PHONE_ID', ''),
    },
  },
} as const;

/**
 * Feature flags derived from which secrets are configured.
 *
 * The app must RUN even with no third-party keys (dev/first boot), so anything
 * that needs a key checks the matching flag first and degrades gracefully:
 *   - razorpay off  → only Cash on Delivery is offered.
 *   - google   off  → only phone login is offered.
 *   - olaMaps  off  → we fall back to the browser's "use my location" for coords.
 */
export const features = {
  razorpay: Boolean(config.razorpay.keyId && config.razorpay.keySecret),
  google: Boolean(config.google.clientId && config.google.clientSecret),
  olaMaps: Boolean(config.olaMaps.apiKey),
} as const;

/**
 * Default values for the `settings` table.
 *
 * These are the values the SEED script inserts on first run. After that, the
 * shop owner edits them from the admin panel — code is never touched again.
 * We keep them here (not in the seed script) so there is one obvious place to
 * see "what the business defaults are".
 */
export const SETTINGS_DEFAULTS = {
  store_name: 'ApnaDukan',
  store_open: 'true',
  currency_symbol: '₹',

  // Delivery rules (all editable from the admin panel later).
  delivery_radius_km: '5',
  free_delivery_threshold: '400',
  delivery_charge: '40',
  min_order_value: '0',

  // Store location — placeholders until the owner sets the real shop coordinates.
  store_latitude: '0.0',
  store_longitude: '0.0',

  // Contact details — placeholders for now.
  support_phone: '+910000000000',
  whatsapp_number: '+910000000000',

  // Marketing banner shown on the home page.
  banner_message: 'Welcome to ApnaDukan — fast local delivery to your door!',
} as const;

// A union of every valid settings key, derived from the defaults above so the
// list stays in sync automatically. Used by `lib/settings.ts` for type safety.
export type SettingKey = keyof typeof SETTINGS_DEFAULTS;

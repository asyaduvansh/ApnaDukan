/**
 * lib/settings.ts
 *
 * BUSINESS configuration layer (Layer 1 of our two-layer config system).
 *
 * The shop owner edits these values from the admin panel; they live in the
 * `settings` table as simple key/value text rows. This file is the typed,
 * commented helper that the rest of the app uses to READ them — so no component
 * ever hardcodes a price, radius, phone number, or banner string.
 *
 * See CLAUDE.md → "Dynamic / config-driven".
 */

import { query, queryOne } from './db';
import { SETTINGS_DEFAULTS, type SettingKey } from './config';

// Shape of a row in the `settings` table.
interface SettingRow {
  key: string;
  value: string;
}

/**
 * Read ONE setting by its key.
 *
 * If the row is missing for any reason, we fall back to the default from
 * config so the app keeps working instead of crashing. Values are stored as
 * text; callers convert to number/boolean using the helpers below.
 */
export async function getSetting(key: SettingKey): Promise<string> {
  const row = await queryOne<SettingRow>(
    'SELECT key, value FROM settings WHERE key = $1',
    [key],
  );
  return row?.value ?? SETTINGS_DEFAULTS[key];
}

/**
 * Read ALL settings at once as a typed object.
 *
 * Handy for pages that need several values (home page, checkout). We start from
 * the defaults and overlay whatever the database currently has, so missing rows
 * are always covered.
 */
export async function getAllSettings(): Promise<Record<SettingKey, string>> {
  const rows = await query<SettingRow>('SELECT key, value FROM settings');

  // Start with a copy of the defaults...
  const result = { ...SETTINGS_DEFAULTS } as Record<SettingKey, string>;

  // ...then overlay any values found in the database.
  for (const row of rows) {
    if (row.key in result) {
      result[row.key as SettingKey] = row.value;
    }
  }
  return result;
}

/**
 * Read a setting and parse it as a NUMBER (e.g. delivery_charge, radius).
 * Falls back to the numeric default if the stored value is not a valid number.
 */
export async function getSettingNumber(key: SettingKey): Promise<number> {
  const raw = await getSetting(key);
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : Number(SETTINGS_DEFAULTS[key]);
}

/**
 * Read a setting and parse it as a BOOLEAN (e.g. store_open).
 * We treat the strings "true"/"1" as true so the admin panel can store either.
 */
export async function getSettingBool(key: SettingKey): Promise<boolean> {
  const raw = (await getSetting(key)).toLowerCase().trim();
  return raw === 'true' || raw === '1' || raw === 'yes';
}

/**
 * Update (or insert) a single setting.
 *
 * Used by the admin panel in a later phase. We always go through this helper so
 * writes are consistent and there is one obvious place to add validation later.
 */
export async function setSetting(key: SettingKey, value: string): Promise<void> {
  await query(
    `INSERT INTO settings (key, value)
     VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [key, value],
  );
}

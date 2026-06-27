/**
 * scripts/seed.ts
 *
 * Inserts sensible DEFAULT values into the `settings` table on first run.
 *
 * The defaults themselves live in `lib/config.ts` (SETTINGS_DEFAULTS) so there
 * is one obvious place to see "what the business starts with". This script just
 * writes them to the database.
 *
 * It uses "ON CONFLICT DO NOTHING", so running it again will NOT overwrite any
 * value the shop owner has since changed from the admin panel. Run it with:
 *
 *   npm run db:seed
 */

import { pool } from '../lib/db';
import { SETTINGS_DEFAULTS } from '../lib/config';

async function seed(): Promise<void> {
  console.log('Seeding default settings...');

  const entries = Object.entries(SETTINGS_DEFAULTS);

  // Insert each default. ON CONFLICT DO NOTHING means existing (possibly
  // owner-edited) rows are left untouched — we only fill in what is missing.
  for (const [key, value] of entries) {
    await pool.query(
      `INSERT INTO settings (key, value)
       VALUES ($1, $2)
       ON CONFLICT (key) DO NOTHING`,
      [key, value],
    );
    console.log(`  • ${key} = ${value}`);
  }

  console.log(`✅ Seed complete — ${entries.length} default settings ensured.`);
}

seed()
  .catch((error) => {
    console.error('❌ Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

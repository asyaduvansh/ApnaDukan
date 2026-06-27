/**
 * scripts/migrate.ts
 *
 * Creates the database structure by running `db/schema.sql`.
 *
 * The schema file uses "IF NOT EXISTS" everywhere, so this script is safe to run
 * as many times as you like — it will never destroy existing data. Run it with:
 *
 *   npm run db:migrate
 *
 * or, inside Docker:
 *
 *   docker compose exec app npm run db:migrate
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pool } from '../lib/db';

async function migrate(): Promise<void> {
  // Read the schema file from disk (one source of truth for table definitions).
  const schemaPath = join(process.cwd(), 'db', 'schema.sql');
  const schemaSql = readFileSync(schemaPath, 'utf8');

  console.log('Running database migration (db/schema.sql)...');
  await pool.query(schemaSql);
  console.log('✅ Migration complete — tables are ready.');
}

// Run, then always close the pool so the script process can exit cleanly.
migrate()
  .catch((error) => {
    console.error('❌ Migration failed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

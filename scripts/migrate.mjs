/**
 * scripts/migrate.mjs
 *
 * Runs db/schema.sql against the database. Written in PLAIN Node (ESM) using the
 * `pg` driver directly — NO TypeScript/tsx — so the exact same script works in
 * development AND inside the lean production image (which has no dev tooling).
 *
 * The schema uses "IF NOT EXISTS" / "ADD COLUMN IF NOT EXISTS" throughout, so
 * this is safe to run on every deploy. Run with:  node scripts/migrate.mjs
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';

async function migrate() {
  // The connection string is the only thing we need — from the environment.
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set.');
  }

  const schemaSql = readFileSync(join(process.cwd(), 'db', 'schema.sql'), 'utf8');

  const pool = new pg.Pool({ connectionString });
  try {
    console.log('Running database migration (db/schema.sql)...');
    await pool.query(schemaSql);
    console.log('✅ Migration complete — tables are ready.');
  } finally {
    await pool.end();
  }
}

migrate().catch((error) => {
  console.error('❌ Migration failed:', error);
  process.exit(1);
});

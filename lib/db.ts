/**
 * lib/db.ts
 *
 * THE single database access layer for the whole app.
 *
 * Every part of the app that needs to talk to PostgreSQL goes through here.
 * We do NOT scatter `new Pool(...)` or raw `pg` calls across components — that
 * way connection handling lives in one place and is easy to reason about.
 *
 * See CLAUDE.md → "Architecture principles".
 */

import { Pool, type QueryResultRow } from 'pg';
import { config } from './config';

/**
 * Reuse a SINGLE connection pool across the app.
 *
 * In development, Next.js hot-reloads modules constantly. If we created a new
 * Pool on every reload we would leak connections until Postgres refused new
 * ones. Stashing the pool on `globalThis` means hot reloads reuse the same
 * pool. In production this branch simply runs once.
 */
const globalForDb = globalThis as unknown as { pgPool?: Pool };

export const pool: Pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString: config.databaseUrl,
  });

if (!config.isProduction) {
  globalForDb.pgPool = pool;
}

/**
 * Run a parameterised SQL query and return the rows.
 *
 * ALWAYS pass user-supplied values via the `params` array (the `$1, $2...`
 * placeholders), never by string-concatenating them into the SQL. This is how
 * we stay safe from SQL injection.
 *
 * Example:
 *   const rows = await query('SELECT * FROM settings WHERE key = $1', ['delivery_charge']);
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await pool.query<T>(text, params as never[]);
  return result.rows;
}

/**
 * Convenience wrapper for queries that expect at most one row (e.g. fetch by
 * primary key). Returns the first row, or `null` when nothing matched.
 */
export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

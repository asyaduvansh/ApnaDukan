/**
 * app/api/health/route.ts
 *
 * A simple health check at /api/health. It verifies the app is up AND can reach
 * the database, returning 200 when healthy and 503 otherwise. Used by the
 * production docker-compose healthcheck and by uptime monitors.
 */

import { query } from '@/lib/db';

// Never cache — a health check must reflect the live state on every call.
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // Cheapest possible query that proves the DB connection works.
    await query('SELECT 1');
    return Response.json({ status: 'ok' });
  } catch {
    return Response.json({ status: 'db_unreachable' }, { status: 503 });
  }
}

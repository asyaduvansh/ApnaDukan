#!/bin/sh
# docker/entrypoint.sh — production container startup.
#
# 1. Apply database migrations (safe to re-run; uses IF NOT EXISTS everywhere).
# 2. Start the Next.js production server.
#
# Running migrations here means every deploy self-heals the schema before the app
# accepts traffic. `set -e` aborts startup if the migration fails.
set -e

echo "→ Running database migrations..."
node scripts/migrate.mjs

echo "→ Starting Next.js (production)..."
exec npm run start

/**
 * app/page.tsx
 *
 * Home page — FOUNDATION placeholder.
 *
 * Its real job right now is to PROVE the whole stack works end-to-end:
 * Next.js (server component) → lib/settings → lib/db → PostgreSQL. Everything
 * shown below is read live from the `settings` table, demonstrating the
 * "nothing hardcoded" rule. The actual storefront (categories, products, cart)
 * is built in later phases.
 *
 * This is a Server Component (no "use client"), so it can read the database
 * directly when the page is rendered on the server.
 */

import { getAllSettings, getSettingBool } from '@/lib/settings';

// This page reads the database on every request (settings can change any time),
// so tell Next.js never to statically pre-render it at build time.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  // Read business config straight from the database. Change any of these from
  // the admin panel (later phase) and this page updates with no code edits.
  const settings = await getAllSettings();
  const storeOpen = await getSettingBool('store_open');

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 p-6">
      {/* Store header — name comes from settings.store_name */}
      <header className="text-center">
        <h1 className="text-3xl font-bold">{settings.store_name}</h1>
        <p
          className={`mt-1 text-sm font-medium ${
            storeOpen ? 'text-green-600' : 'text-red-600'
          }`}
        >
          {storeOpen ? '🟢 Open for orders' : '🔴 Currently closed'}
        </p>
      </header>

      {/* Marketing banner — text comes from settings.banner_message */}
      <section className="rounded-xl bg-yellow-100 p-4 text-center text-sm font-medium text-yellow-900">
        {settings.banner_message}
      </section>

      {/* A tiny "live settings" panel so we can SEE the dynamic values working.
          This is a foundation diagnostic and will be removed once the real
          storefront UI replaces it. */}
      <section className="rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-base font-semibold">
          Live delivery settings (from database)
        </h2>
        <dl className="space-y-1 text-sm">
          <Row
            label="Delivery radius"
            value={`${settings.delivery_radius_km} km`}
          />
          <Row
            label="Delivery charge"
            value={`${settings.currency_symbol}${settings.delivery_charge}`}
          />
          <Row
            label="Free delivery above"
            value={`${settings.currency_symbol}${settings.free_delivery_threshold}`}
          />
          <Row
            label="Minimum order"
            value={`${settings.currency_symbol}${settings.min_order_value}`}
          />
          <Row label="Support" value={settings.support_phone} />
        </dl>
      </section>

      <footer className="mt-auto text-center text-xs text-gray-400">
        ApnaDukan · Phase 1 foundation
      </footer>
    </main>
  );
}

/**
 * Small reusable label/value row for the diagnostic panel above. Kept local to
 * this file because it is only used here; real shared components will live in
 * `components/` in later phases.
 */
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-gray-500">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

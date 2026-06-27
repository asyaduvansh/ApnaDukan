/**
 * app/page.tsx
 *
 * The customer-facing HOME PAGE (storefront).
 *
 * This is a Server Component: it loads everything from the database once, on the
 * server, then hands the data to presentational/interactive components. The flow
 * top-to-bottom is:
 *   1. Read business settings (banner text, phone, WhatsApp, currency).
 *   2. Read active categories (in the owner's order) and active products.
 *   3. Render the sticky Banner + the interactive Storefront (search + rows).
 *
 * Every value shown comes from the DB or settings — nothing is hardcoded.
 */

import Banner from '@/components/Banner';
import Storefront from '@/components/Storefront';
import AccountBar from '@/components/auth/AccountBar';
import { getAllSettings, getSettingBool } from '@/lib/settings';
import { getCategories } from '@/lib/categories';
import { getProducts } from '@/lib/products';

// The page depends on live DB data that changes whenever the owner edits the
// catalog, so never statically pre-render it at build time.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  // Load everything we need in parallel (settings + catalog) for speed.
  const [settings, storeOpen, categories, products] = await Promise.all([
    getAllSettings(),
    getSettingBool('store_open'),
    getCategories({ activeOnly: true }), // storefront hides disabled categories
    getProducts({ activeOnly: true }), // ...and disabled products
  ]);

  return (
    <main className="min-h-screen bg-gray-50">
      {/* Login state strip (greeting + logout, or a login link). */}
      <AccountBar />

      {/* Sticky top banner — message + tap-to-call + WhatsApp, all from settings. */}
      <Banner
        storeName={settings.store_name}
        message={settings.banner_message}
        supportPhone={settings.support_phone}
        whatsappNumber={settings.whatsapp_number}
      />

      {/* If the owner has flipped store_open to false, tell customers up front. */}
      {!storeOpen && (
        <p className="bg-red-50 px-4 py-2 text-center text-sm font-medium text-red-700">
          🔴 The store is currently closed. You can browse, but ordering is paused.
        </p>
      )}

      {/* The browsable catalog: search, Trending, and one row per category. */}
      <Storefront
        categories={categories}
        products={products}
        currencySymbol={settings.currency_symbol}
      />
    </main>
  );
}

/**
 * app/layout.tsx
 *
 * The ROOT layout that wraps every page. In the App Router this is where we set
 * the <html>/<body> shell, global metadata, and the app-wide providers.
 *
 * The store name (browser title + PWA app name) is read from the `settings`
 * table so the owner can rename the store without us editing code. PWA bits
 * (manifest link, theme colour, apple icons) + the service-worker registrar live
 * here so every page is installable.
 */

import type { Metadata, Viewport } from 'next';
import { getSetting } from '@/lib/settings';
import { SETTINGS_DEFAULTS } from '@/lib/config';
import { CartProvider } from '@/components/cart/CartProvider';
import CartButton from '@/components/cart/CartButton';
import { ToastProvider } from '@/components/ui/ToastProvider';
import ServiceWorkerRegister from '@/components/pwa/ServiceWorkerRegister';
import './globals.css';

// `generateMetadata` runs on the server, so it can read from the database.
// Sets the title/description from store_name, and wires up the PWA manifest +
// icons so the app installs cleanly on phones.
export async function generateMetadata(): Promise<Metadata> {
  // This runs for static pages too (404, etc.). During `next build` the DB isn't
  // reachable, so fall back to the default name instead of failing the build.
  const storeName = await getSetting('store_name').catch(
    () => SETTINGS_DEFAULTS.store_name,
  );
  return {
    title: storeName,
    description: `${storeName} — fast local delivery to your door.`,
    manifest: '/manifest.webmanifest',
    applicationName: storeName,
    appleWebApp: { capable: true, statusBarStyle: 'default', title: storeName },
    icons: {
      icon: '/icons/favicon-32.png',
      apple: '/icons/apple-touch-icon.png',
    },
  };
}

// The viewport + theme colour (the address bar / splash tint on mobile).
export const viewport: Viewport = {
  themeColor: '#059669',
  width: 'device-width',
  initialScale: 1,
  // Stops iOS from zooming form inputs and lets the app feel native.
  maximumScale: 1,
};

// The shared HTML shell. Children are the individual page contents.
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      {/* Providers wrap every page: cart state, toast notifications. CartButton is
          the floating "View cart" bar; ServiceWorkerRegister makes the PWA work. */}
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        <ToastProvider>
          <CartProvider>
            {children}
            <CartButton />
          </CartProvider>
        </ToastProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}

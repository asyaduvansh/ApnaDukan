/**
 * app/layout.tsx
 *
 * The ROOT layout that wraps every page. In the App Router this is where we set
 * the <html>/<body> shell and global metadata.
 *
 * The store name in the browser-tab title is read from the `settings` table so
 * the owner can rename the store from the admin panel without us editing code.
 */

import type { Metadata } from 'next';
import { getSetting } from '@/lib/settings';
import { CartProvider } from '@/components/cart/CartProvider';
import CartButton from '@/components/cart/CartButton';
import './globals.css';

// `generateMetadata` runs on the server, so it can read from the database.
// This sets the page <title> dynamically from the store_name setting.
export async function generateMetadata(): Promise<Metadata> {
  const storeName = await getSetting('store_name');
  return {
    title: storeName,
    description: `${storeName} — fast local delivery to your door.`,
  };
}

// The shared HTML shell. Children are the individual page contents.
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      {/* CartProvider makes the cart available to every page; CartButton is the
          floating "View cart" bar that shows while browsing. */}
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        <CartProvider>
          {children}
          <CartButton />
        </CartProvider>
      </body>
    </html>
  );
}

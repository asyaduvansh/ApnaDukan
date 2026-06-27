/**
 * app/manifest.webmanifest/route.ts
 *
 * Serves the PWA manifest at /manifest.webmanifest. It's a route handler (not a
 * static file) so the app NAME comes from the `settings` table (store_name) —
 * the owner can rename the store and the installed app updates, with no code
 * change (config-driven rule). Brand colours are technical constants.
 */

import { getSetting } from '@/lib/settings';

// The manifest depends on a DB setting, so don't statically cache it.
export const dynamic = 'force-dynamic';

export async function GET() {
  const storeName = await getSetting('store_name');

  const manifest = {
    name: storeName,
    short_name: storeName,
    description: `${storeName} — fast local delivery to your door.`,
    start_url: '/',
    scope: '/',
    display: 'standalone', // opens like an app, no browser chrome
    orientation: 'portrait',
    background_color: '#ffffff', // clean white splash behind the icon
    theme_color: '#059669', // emerald brand colour
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  };

  return new Response(JSON.stringify(manifest), {
    headers: { 'Content-Type': 'application/manifest+json' },
  });
}

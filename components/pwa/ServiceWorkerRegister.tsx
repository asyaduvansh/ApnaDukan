'use client';

/**
 * components/pwa/ServiceWorkerRegister.tsx
 *
 * Registers the service worker (public/sw.js) once the page has loaded. This is
 * what turns the site into an installable PWA (enables "Add to Home Screen" and
 * offline support).
 *
 * We only register in PRODUCTION: in development the SW's caching just gets in
 * the way of hot-reload. It renders nothing — it's a side-effect-only component.
 */

import { useEffect } from 'react';

export default function ServiceWorkerRegister() {
  useEffect(() => {
    // Skip in dev, and on browsers without SW support.
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;

    // Register after load so it never competes with the first render.
    const onLoad = () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Registration failures are non-fatal — the site still works online.
      });
    };
    window.addEventListener('load', onLoad);
    return () => window.removeEventListener('load', onLoad);
  }, []);

  return null;
}

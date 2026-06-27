/**
 * components/Banner.tsx
 *
 * The sticky top banner on the storefront. It shows the marketing message and
 * gives the customer one-tap ways to reach the shop: a phone call and WhatsApp.
 *
 * EVERY value here (message, phone, WhatsApp number) comes from the `settings`
 * table via props — nothing is hardcoded, so the owner edits all of it from the
 * admin panel. This is a presentational server component (no interactivity
 * beyond plain links), so it can render on the server.
 */

import { digitsOnly } from '@/lib/format';

interface BannerProps {
  message: string; // settings.banner_message
  supportPhone: string; // settings.support_phone
  whatsappNumber: string; // settings.whatsapp_number
  storeName: string; // settings.store_name
}

export default function Banner({
  message,
  supportPhone,
  whatsappNumber,
  storeName,
}: BannerProps) {
  // Build the link targets. tel: wants the raw phone; wa.me wants digits only.
  const telHref = `tel:${supportPhone}`;
  const whatsappHref = `https://wa.me/${digitsOnly(whatsappNumber)}`;

  return (
    <header className="sticky top-0 z-50 bg-emerald-600 text-white shadow-md">
      <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-2">
        {/* Store name keeps the header branded. */}
        <span className="text-base font-bold">{storeName}</span>

        {/* Quick-contact buttons. aria-labels keep them accessible. */}
        <div className="flex items-center gap-2">
          <a
            href={telHref}
            aria-label="Call the store"
            className="rounded-full bg-white/15 px-3 py-1 text-sm font-medium active:bg-white/30"
          >
            📞 Call
          </a>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Message the store on WhatsApp"
            className="rounded-full bg-white/15 px-3 py-1 text-sm font-medium active:bg-white/30"
          >
            💬 WhatsApp
          </a>
        </div>
      </div>

      {/* The marketing message strip below the action bar. */}
      <div className="bg-emerald-700 px-4 py-1.5 text-center text-xs font-medium">
        {message}
      </div>
    </header>
  );
}

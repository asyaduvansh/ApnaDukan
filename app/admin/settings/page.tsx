/**
 * app/admin/settings/page.tsx
 *
 * Settings editor for the storefront banner + contact details. These three
 * values feed the sticky Banner on the home page, so editing them here changes
 * what every customer sees — with no code change. (More settings can be added to
 * this screen later; the `settings` table already holds them all.)
 */

import { getSetting } from '@/lib/settings';
import { updateSettingsAction } from '../actions';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  // Read the current values so the form shows what's live right now.
  const [bannerMessage, supportPhone, whatsappNumber] = await Promise.all([
    getSetting('banner_message'),
    getSetting('support_phone'),
    getSetting('whatsapp_number'),
  ]);

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-1 text-xl font-bold">Settings</h1>
      <p className="mb-4 text-sm text-gray-500">
        These appear in the banner at the top of the store.
      </p>

      <form
        action={updateSettingsAction}
        className="space-y-4 rounded-xl border border-gray-200 bg-white p-4"
      >
        {/* Banner message shown to every customer. */}
        <div>
          <label htmlFor="banner_message" className="mb-1 block text-sm font-medium">
            Banner message
          </label>
          <textarea
            id="banner_message"
            name="banner_message"
            rows={2}
            required
            defaultValue={bannerMessage}
            className={inputClass}
          />
        </div>

        {/* Phone used by the "Call" button (tel: link). */}
        <div>
          <label htmlFor="support_phone" className="mb-1 block text-sm font-medium">
            Support phone (Call button)
          </label>
          <input
            id="support_phone"
            name="support_phone"
            required
            defaultValue={supportPhone}
            className={inputClass}
            placeholder="+9198XXXXXXXX"
          />
        </div>

        {/* Number used by the WhatsApp button (wa.me link). */}
        <div>
          <label htmlFor="whatsapp_number" className="mb-1 block text-sm font-medium">
            WhatsApp number
          </label>
          <input
            id="whatsapp_number"
            name="whatsapp_number"
            required
            defaultValue={whatsappNumber}
            className={inputClass}
            placeholder="+9198XXXXXXXX"
          />
        </div>

        <button className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white">
          Save settings
        </button>
      </form>
    </div>
  );
}

const inputClass =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-emerald-500';

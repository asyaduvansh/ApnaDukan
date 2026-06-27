/**
 * app/admin/settings/page.tsx
 *
 * Settings editor. Two groups:
 *   1. Storefront banner + contact (banner_message, support_phone, whatsapp).
 *   2. Delivery & store location — the values that drive pricing and the
 *      delivery-radius GEOFENCE. Changing delivery_radius_km here (e.g. 5 → 7 →
 *      10) immediately changes who we deliver to, with no code change. The store
 *      latitude/longitude set the centre of that radius.
 *
 * Everything reads from / writes to the `settings` table via lib/settings and
 * the updateSettingsAction server action — nothing is hardcoded.
 */

import { getAllSettings } from '@/lib/settings';
import { updateSettingsAction } from '../actions';
import { assertAdminAccess } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  // Block non-admins before any data loads (see lib/admin).
  await assertAdminAccess();
  // Load every setting so each field shows its current value.
  const s = await getAllSettings();

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-4 text-xl font-bold">Settings</h1>

      <form
        action={updateSettingsAction}
        className="space-y-6 rounded-xl border border-gray-200 bg-white p-4"
      >
        {/* --- Storefront banner + contact --- */}
        <fieldset className="space-y-4">
          <legend className="text-sm font-semibold text-gray-700">Storefront</legend>
          <Field label="Banner message" name="banner_message" defaultValue={s.banner_message} textarea />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Support phone" name="support_phone" defaultValue={s.support_phone} />
            <Field label="WhatsApp number" name="whatsapp_number" defaultValue={s.whatsapp_number} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Currency symbol" name="currency_symbol" defaultValue={s.currency_symbol} />
            {/* store_open checkbox; the hidden marker lets the action persist "false". */}
            <label className="mt-6 flex items-center gap-2 text-sm">
              <input type="hidden" name="store_open_present" value="1" />
              <input type="checkbox" name="store_open" defaultChecked={s.store_open === 'true'} className="h-4 w-4" />
              Store open for orders
            </label>
          </div>
        </fieldset>

        {/* --- Delivery & store location (geofence + pricing) --- */}
        <fieldset className="space-y-4 border-t pt-4">
          <legend className="text-sm font-semibold text-gray-700">Delivery & geofence</legend>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Delivery radius (km)" name="delivery_radius_km" defaultValue={s.delivery_radius_km} type="number" />
            <Field label="Delivery charge" name="delivery_charge" defaultValue={s.delivery_charge} type="number" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Free delivery above" name="free_delivery_threshold" defaultValue={s.free_delivery_threshold} type="number" />
            <Field label="Minimum order value" name="min_order_value" defaultValue={s.min_order_value} type="number" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Store latitude" name="store_latitude" defaultValue={s.store_latitude} />
            <Field label="Store longitude" name="store_longitude" defaultValue={s.store_longitude} />
          </div>
          <p className="text-xs text-gray-500">
            The radius is centred on the store latitude/longitude. Leave both at 0 to
            disable the geofence (all areas allowed).
          </p>
        </fieldset>

        <button className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white">
          Save settings
        </button>
      </form>
    </div>
  );
}

// Reusable labelled field (input or textarea) so every row looks consistent.
function Field({
  label,
  name,
  defaultValue,
  type = 'text',
  textarea = false,
}: {
  label: string;
  name: string;
  defaultValue: string;
  type?: string;
  textarea?: boolean;
}) {
  const cls = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-emerald-500';
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium text-gray-700">
        {label}
      </label>
      {textarea ? (
        <textarea id={name} name={name} rows={2} defaultValue={defaultValue} className={cls} />
      ) : (
        <input id={name} name={name} type={type} step="any" defaultValue={defaultValue} className={cls} />
      )}
    </div>
  );
}

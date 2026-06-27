/**
 * app/admin/coupons/page.tsx
 *
 * Coupon management: create discount codes and switch them on/off or delete them.
 * Codes the owner creates here are what customers type at the cart; the discount
 * is always re-validated and recomputed on the server (lib/coupons), so the
 * amounts shown here are just the rules, never the source of truth at checkout.
 */

import { getCoupons } from '@/lib/coupons';
import { getSetting } from '@/lib/settings';
import { formatMoney } from '@/lib/format';
import { createCouponAction, toggleCouponActiveAction, deleteCouponAction } from '../actions';
import { assertAdminAccess } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export default async function AdminCouponsPage() {
  // Block non-admins before any data loads (see lib/admin).
  await assertAdminAccess();
  const [coupons, currencySymbol] = await Promise.all([getCoupons(), getSetting('currency_symbol')]);

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold">Coupons ({coupons.length})</h1>

      {/* --- Create coupon --- */}
      <form action={createCouponAction} className="mb-6 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold">Add coupon</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <input name="code" required placeholder="CODE (e.g. SAVE50)" className={inputClass} />
          <select name="type" defaultValue="flat" className={inputClass}>
            <option value="flat">Flat amount off</option>
            <option value="percent">Percentage off</option>
          </select>
          <input name="value" type="number" step="any" min="0" required placeholder="Value" className={inputClass} />
          <input name="min_order" type="number" step="any" min="0" defaultValue="0" placeholder="Min order" className={inputClass} />
          <input name="expiry" type="date" className={inputClass} title="Expiry (optional)" />
          <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
            Add coupon
          </button>
        </div>
        <p className="mt-2 text-xs text-gray-500">
          Flat = fixed amount off; Percent = % off. Min order is the subtotal needed to use it.
          Leave expiry blank for no expiry.
        </p>
      </form>

      {/* --- Existing coupons --- */}
      {coupons.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
          No coupons yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {coupons.map((c) => (
            <li key={c.id} className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-3">
              <div>
                <p className="text-sm font-semibold">
                  {c.code}
                  <span className="ml-2 font-normal text-gray-500">
                    {c.type === 'percent' ? `${c.value}% off` : `${formatMoney(currencySymbol, c.value)} off`}
                    {c.min_order > 0 && ` · min ${formatMoney(currencySymbol, c.min_order)}`}
                  </span>
                </p>
                <p className="text-xs text-gray-400">
                  {c.expiry ? `Expires ${new Date(c.expiry).toLocaleDateString()}` : 'No expiry'}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {/* Toggle active. */}
                <form action={toggleCouponActiveAction.bind(null, c.id, !c.is_active)}>
                  <button
                    className={`rounded px-2 py-1 text-xs font-medium ${
                      c.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {c.is_active ? 'Active' : 'Off'}
                  </button>
                </form>
                {/* Delete. */}
                <form action={deleteCouponAction.bind(null, c.id)}>
                  <button className="rounded bg-red-50 px-2 py-1 text-xs font-medium text-red-600">Delete</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const inputClass =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-emerald-500';

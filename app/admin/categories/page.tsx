/**
 * app/admin/categories/page.tsx
 *
 * Category management: add a category, and for each existing one rename it,
 * change its type (permanent / seasonal / trending), change its icon, toggle
 * active, reorder it up/down, or delete it.
 *
 * The "type" field is what lets the owner repurpose a section later — e.g. edit
 * a 'seasonal' category's name from "Summer Essentials" to "Winter Essentials"
 * without any code change. Everything here writes via server actions.
 */

import { getCategories } from '@/lib/categories';
import {
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
  moveCategoryAction,
} from '../actions';
import { assertAdminAccess } from '@/lib/admin';

export const dynamic = 'force-dynamic';

// The category types offered in the dropdowns, defined once as data.
const TYPE_OPTIONS = ['permanent', 'seasonal', 'trending'] as const;

export default async function AdminCategoriesPage() {
  // Block non-admins before any data loads (see lib/admin).
  await assertAdminAccess();
  // Full list in display order (admin sees inactive ones too).
  const categories = await getCategories();

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold">Categories ({categories.length})</h1>

      {/* --- Add a new category --- */}
      <form
        action={createCategoryAction}
        className="mb-6 rounded-xl border border-gray-200 bg-white p-4"
      >
        <h2 className="mb-3 text-sm font-semibold">Add category</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            name="name"
            required
            placeholder="Name (e.g. Summer Essentials)"
            className={`${inputClass} sm:col-span-2`}
          />
          <select name="type" defaultValue="permanent" className={inputClass}>
            {TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input name="icon" placeholder="Icon (emoji)" className={inputClass} />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="is_active" defaultChecked className="h-4 w-4" />
            Active
          </label>
          <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
            Add category
          </button>
        </div>
      </form>

      {/* --- Existing categories --- */}
      {categories.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
          No categories yet. Add one above.
        </p>
      ) : (
        <ul className="space-y-2">
          {categories.map((c, index) => (
            <li key={c.id} className="rounded-xl border border-gray-200 bg-white p-3">
              {/* Inline edit form: rename / change type / icon / active in one save. */}
              <form
                action={updateCategoryAction.bind(null, c.id)}
                className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center"
              >
                <input name="name" defaultValue={c.name} className={`${inputClass} sm:col-span-4`} />
                <select name="type" defaultValue={c.type} className={`${inputClass} sm:col-span-2`}>
                  {TYPE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  name="icon"
                  defaultValue={c.icon ?? ''}
                  placeholder="icon"
                  className={`${inputClass} sm:col-span-2`}
                />
                <label className="flex items-center gap-2 text-sm sm:col-span-2">
                  <input
                    type="checkbox"
                    name="is_active"
                    defaultChecked={c.is_active}
                    className="h-4 w-4"
                  />
                  Active
                </label>
                <button className="rounded-lg bg-gray-900 px-3 py-2 text-xs font-semibold text-white sm:col-span-2">
                  Save
                </button>
              </form>

              {/* Reorder + delete controls (separate one-button forms). The up
                  arrow is disabled on the first row, down on the last. */}
              <div className="mt-2 flex items-center gap-1 border-t border-gray-100 pt-2">
                <form action={moveCategoryAction.bind(null, c.id, 'up')}>
                  <button
                    disabled={index === 0}
                    className="rounded bg-gray-100 px-2 py-1 text-xs disabled:opacity-30"
                  >
                    ↑ Up
                  </button>
                </form>
                <form action={moveCategoryAction.bind(null, c.id, 'down')}>
                  <button
                    disabled={index === categories.length - 1}
                    className="rounded bg-gray-100 px-2 py-1 text-xs disabled:opacity-30"
                  >
                    ↓ Down
                  </button>
                </form>
                <span className="flex-1" />
                <span className="text-xs text-gray-400">slug: {c.slug}</span>
                <form action={deleteCategoryAction.bind(null, c.id)}>
                  <button className="rounded bg-red-50 px-2 py-1 text-xs font-medium text-red-600">
                    Delete
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Shared input styling, matching the product form.
const inputClass =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-emerald-500';

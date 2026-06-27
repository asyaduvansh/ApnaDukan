/**
 * components/admin/ProductForm.tsx
 *
 * One reusable form for BOTH "add product" and "edit product" — no duplicated
 * markup. The parent passes the server action to run on submit and, for editing,
 * the existing product to pre-fill the fields.
 *
 * This is a server component: it renders a plain HTML <form> whose `action` is a
 * server action, so the write happens on the server with no client JS needed.
 * The category dropdown is populated from the DB (passed in), never hardcoded.
 */

import type { Category, Product } from '@/lib/types';

interface ProductFormProps {
  // The server action to handle the submit (create, or update bound to an id).
  action: (formData: FormData) => void | Promise<void>;
  categories: Category[];
  currencySymbol: string;
  product?: Product; // present when editing; absent when adding
}

export default function ProductForm({
  action,
  categories,
  currencySymbol,
  product,
}: ProductFormProps) {
  const isEdit = Boolean(product);

  return (
    <form action={action} className="space-y-4">
      {/* --- Name (required) --- */}
      <Field label="Product name" htmlFor="name">
        <input
          id="name"
          name="name"
          required
          defaultValue={product?.name ?? ''}
          className={inputClass}
          placeholder="e.g. Amul Butter"
        />
      </Field>

      {/* --- Description (optional) --- */}
      <Field label="Description" htmlFor="description">
        <textarea
          id="description"
          name="description"
          rows={2}
          defaultValue={product?.description ?? ''}
          className={inputClass}
          placeholder="Short description shown to customers"
        />
      </Field>

      {/* --- Price + MRP. Discount is auto-calculated by the DB, so it's not an
              editable field — we just remind the owner of that here. --- */}
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Price (${currencySymbol})`} htmlFor="price">
          <input
            id="price"
            name="price"
            type="number"
            min="0"
            step="0.01"
            required
            defaultValue={product?.price ?? ''}
            className={inputClass}
          />
        </Field>
        <Field label={`MRP (${currencySymbol})`} htmlFor="mrp">
          <input
            id="mrp"
            name="mrp"
            type="number"
            min="0"
            step="0.01"
            required
            defaultValue={product?.mrp ?? ''}
            className={inputClass}
          />
        </Field>
      </div>
      <p className="-mt-2 text-xs text-gray-500">
        Discount % is calculated automatically from Price and MRP.
      </p>

      {/* --- Stock + Unit --- */}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Stock (quantity)" htmlFor="stock">
          <input
            id="stock"
            name="stock"
            type="number"
            min="0"
            step="1"
            required
            defaultValue={product?.stock ?? 0}
            className={inputClass}
          />
        </Field>
        <Field label="Unit" htmlFor="unit">
          <input
            id="unit"
            name="unit"
            defaultValue={product?.unit ?? ''}
            className={inputClass}
            placeholder="e.g. 500g, 1L"
          />
        </Field>
      </div>

      {/* --- Category dropdown, populated from the DB. "— None —" = uncategorised. --- */}
      <Field label="Category" htmlFor="category_id">
        <select
          id="category_id"
          name="category_id"
          defaultValue={product?.category_id ?? ''}
          className={inputClass}
        >
          <option value="">— None —</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>

      {/* --- Image: upload a file OR paste a URL. The current image (if any) is
              shown and carried via the URL field so editing keeps it. --- */}
      <Field label="Product image" htmlFor="image">
        {product?.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_url}
            alt={product.name}
            className="mb-2 h-20 w-20 rounded-lg border object-contain"
          />
        )}
        <input
          id="image"
          name="image"
          type="file"
          accept="image/*"
          className="block w-full text-sm"
        />
        {/* Carries the existing URL so it isn't lost on edit; can also be used to
            paste an external image URL instead of uploading. */}
        <input
          name="image_url"
          defaultValue={product?.image_url ?? ''}
          className={`${inputClass} mt-2`}
          placeholder="…or paste an image URL"
        />
      </Field>

      {/* --- Visibility toggles --- */}
      <div className="flex gap-6">
        <Checkbox name="is_active" label="Active (visible in store)" defaultChecked={product?.is_active ?? true} />
        <Checkbox name="is_trending" label="Show in Trending" defaultChecked={product?.is_trending ?? false} />
      </div>

      {/* --- Submit --- */}
      <button
        type="submit"
        className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white"
      >
        {isEdit ? 'Save changes' : 'Add product'}
      </button>
    </form>
  );
}

// Shared input styling (kept in one constant so all fields look consistent).
const inputClass =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-emerald-500';

// Small labelled-field wrapper so every field has consistent spacing/markup.
function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-gray-700">
        {label}
      </label>
      {children}
    </div>
  );
}

// Reusable labelled checkbox.
function Checkbox({
  name,
  label,
  defaultChecked,
}: {
  name: string;
  label: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-4 w-4" />
      {label}
    </label>
  );
}

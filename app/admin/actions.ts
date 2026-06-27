'use server';

/**
 * app/admin/actions.ts
 *
 * SERVER ACTIONS for the admin panel. Per CLAUDE.md, every WRITE goes through
 * the server (never the client), and all SQL is delegated to the lib/* data
 * layer — these actions only parse the submitted form, call the right helper,
 * and refresh the affected pages.
 *
 * "use server" at the top means every exported function here runs on the server
 * and can be used directly as a <form action={...}> handler.
 */

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import type { CategoryType } from '@/lib/types';
import {
  createCategory,
  updateCategory,
  deleteCategory,
  setCategoryActive,
  moveCategory,
} from '@/lib/categories';
import {
  createProduct,
  updateProduct,
  deleteProduct,
  setProductActive,
  setProductTrending,
  type ProductInput,
} from '@/lib/products';
import { saveUploadedImage } from '@/lib/upload';
import { setSetting, getSetting } from '@/lib/settings';
import type { SettingKey } from '@/lib/config';
import { updateOrderStatus } from '@/lib/orders';
import { isAdminSettableStatus } from '@/lib/orderStatus';
import { notifyOrderStatusChange } from '@/lib/notify';
import { createCoupon, setCouponActive, deleteCoupon, type CouponType } from '@/lib/coupons';
import { requireAdmin } from '@/lib/admin';

// ---------------------------------------------------------------------------
// Small form-parsing helpers (kept here so each action stays readable).
// ---------------------------------------------------------------------------

// Read a required text field, trimmed. Throws if missing — the action then fails
// loudly rather than writing half-empty data.
function readText(form: FormData, key: string): string {
  const value = (form.get(key) ?? '').toString().trim();
  if (!value) throw new Error(`Missing required field "${key}".`);
  return value;
}

// Read an optional text field; returns null when blank so the DB stores NULL.
function readOptionalText(form: FormData, key: string): string | null {
  const value = (form.get(key) ?? '').toString().trim();
  return value === '' ? null : value;
}

// Read a number field, falling back to 0 when blank/invalid.
function readNumber(form: FormData, key: string): number {
  const n = Number((form.get(key) ?? '').toString().trim());
  return Number.isFinite(n) ? n : 0;
}

// A checkbox is present in the form data only when ticked, so presence === true.
function readBool(form: FormData, key: string): boolean {
  return form.get(key) !== null;
}

// Narrow a free-form string to a valid CategoryType (defensive against tampering).
function readCategoryType(form: FormData): CategoryType {
  const raw = (form.get('type') ?? 'permanent').toString();
  const allowed: CategoryType[] = ['permanent', 'seasonal', 'trending'];
  return (allowed as string[]).includes(raw) ? (raw as CategoryType) : 'permanent';
}

// Refresh the pages that show catalog data after any catalog change, so both the
// admin lists AND the public storefront reflect the edit immediately.
function revalidateCatalog(): void {
  revalidatePath('/'); // storefront
  revalidatePath('/admin/products');
  revalidatePath('/admin/categories');
}

// ---------------------------------------------------------------------------
// CATEGORY actions
// ---------------------------------------------------------------------------

// Create a category from the "add category" form on the categories page.
export async function createCategoryAction(form: FormData): Promise<void> {
  await requireAdmin();
  await createCategory({
    name: readText(form, 'name'),
    type: readCategoryType(form),
    icon: readOptionalText(form, 'icon'),
    is_active: readBool(form, 'is_active'),
  });
  revalidateCatalog();
}

// Update a category (rename / change type / icon / active) — id is bound in.
export async function updateCategoryAction(id: number, form: FormData): Promise<void> {
  await requireAdmin();
  await updateCategory(id, {
    name: readText(form, 'name'),
    type: readCategoryType(form),
    icon: readOptionalText(form, 'icon'),
    is_active: readBool(form, 'is_active'),
  });
  revalidateCatalog();
}

// Delete a category (its products survive, just uncategorised).
export async function deleteCategoryAction(id: number): Promise<void> {
  await requireAdmin();
  await deleteCategory(id);
  revalidateCatalog();
}

// Quick show/hide toggle from the list. The new value is passed in directly.
export async function toggleCategoryActiveAction(id: number, active: boolean): Promise<void> {
  await requireAdmin();
  await setCategoryActive(id, active);
  revalidateCatalog();
}

// Reorder via the up/down arrows in the list.
export async function moveCategoryAction(id: number, direction: 'up' | 'down'): Promise<void> {
  await requireAdmin();
  await moveCategory(id, direction);
  revalidateCatalog();
}

// ---------------------------------------------------------------------------
// PRODUCT actions
// ---------------------------------------------------------------------------

// Shared form → ProductInput parsing for create and update. Handles the image:
// a newly uploaded file wins; otherwise we keep whatever image_url was provided
// (a pasted URL, or the hidden "current" value carried by the edit form).
async function readProductInput(form: FormData): Promise<ProductInput> {
  const uploaded = await saveUploadedImage(form.get('image') as File | null);
  const image_url = uploaded ?? readOptionalText(form, 'image_url');

  // category_id is optional; "" (the "— none —" option) becomes null.
  const categoryRaw = (form.get('category_id') ?? '').toString().trim();
  const category_id = categoryRaw === '' ? null : Number(categoryRaw);

  return {
    name: readText(form, 'name'),
    description: readOptionalText(form, 'description'),
    price: readNumber(form, 'price'),
    mrp: readNumber(form, 'mrp'),
    stock: readNumber(form, 'stock'),
    unit: readOptionalText(form, 'unit'),
    image_url,
    category_id,
    is_active: readBool(form, 'is_active'),
    is_trending: readBool(form, 'is_trending'),
  };
}

// Create a product, then go back to the product list.
export async function createProductAction(form: FormData): Promise<void> {
  await requireAdmin();
  await createProduct(await readProductInput(form));
  revalidateCatalog();
  redirect('/admin/products');
}

// Update a product (id bound in), then go back to the product list.
export async function updateProductAction(id: number, form: FormData): Promise<void> {
  await requireAdmin();
  await updateProduct(id, await readProductInput(form));
  revalidateCatalog();
  redirect('/admin/products');
}

// Delete a product from the list.
export async function deleteProductAction(id: number): Promise<void> {
  await requireAdmin();
  await deleteProduct(id);
  revalidateCatalog();
}

// Quick toggles from the product list (active / trending). New value passed in.
export async function toggleProductActiveAction(id: number, active: boolean): Promise<void> {
  await requireAdmin();
  await setProductActive(id, active);
  revalidateCatalog();
}
export async function toggleProductTrendingAction(id: number, trending: boolean): Promise<void> {
  await requireAdmin();
  await setProductTrending(id, trending);
  revalidateCatalog();
}

// ---------------------------------------------------------------------------
// SETTINGS actions
// ---------------------------------------------------------------------------

// Save the settings the owner edits from /admin/settings. Each value is written
// through lib/settings so it lands in the `settings` table. This covers the
// storefront banner/contact AND the delivery rules + store location that drive
// the geofence — e.g. changing delivery_radius_km here (5 → 7 → 10) instantly
// changes who we deliver to, with NO code change.
export async function updateSettingsAction(form: FormData): Promise<void> {
  await requireAdmin();
  // The list of settings keys this screen is allowed to write. We only save a
  // key if it was actually present in the submitted form.
  const editableKeys: SettingKey[] = [
    'banner_message',
    'support_phone',
    'whatsapp_number',
    'store_open',
    'currency_symbol',
    'delivery_radius_km',
    'delivery_charge',
    'free_delivery_threshold',
    'min_order_value',
    'store_latitude',
    'store_longitude',
  ];

  for (const key of editableKeys) {
    const raw = form.get(key);
    if (raw === null) continue; // field not on the form → leave it unchanged

    // store_open is a checkbox: present means "true", absent handled above.
    // (We special-case it so an unchecked box saves "false".)
    const value = key === 'store_open' ? 'true' : raw.toString().trim();
    await setSetting(key, value);
  }

  // store_open checkbox: if it's part of this form but unchecked, persist "false".
  if (form.has('store_open_present') && form.get('store_open') === null) {
    await setSetting('store_open', 'false');
  }

  revalidatePath('/'); // storefront uses these immediately
  revalidatePath('/admin/settings');
}

// ---------------------------------------------------------------------------
// ORDER status actions
// ---------------------------------------------------------------------------

/**
 * Move an order to a new fulfilment status (Placed → Packed → Out → Delivered,
 * or Cancelled). After the change we notify the customer — pluggable + safe, so
 * if no notification provider is configured it just no-ops. The status string is
 * bound in from the button the owner clicks.
 */
export async function updateOrderStatusAction(orderId: number, status: string): Promise<void> {
  await requireAdmin();
  // Defensive: only allow the statuses the admin UI is meant to set.
  if (!isAdminSettableStatus(status)) return;

  const { updated, customerPhone } = await updateOrderStatus(orderId, status);
  if (updated) {
    // Tell the customer (skips silently if notifications aren't configured).
    const storeName = await getSetting('store_name');
    await notifyOrderStatusChange({ toPhone: customerPhone, orderId, status, storeName });
  }

  // Refresh the screens that show this order, for both admin and customer.
  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath('/orders');
  revalidatePath(`/orders/${orderId}`);
}

// ---------------------------------------------------------------------------
// COUPON actions
// ---------------------------------------------------------------------------

// Create a coupon from the admin form. expiry is optional (blank = never expires).
export async function createCouponAction(form: FormData): Promise<void> {
  await requireAdmin();
  const type = (form.get('type') ?? 'flat').toString() === 'percent' ? 'percent' : 'flat';
  const expiryRaw = (form.get('expiry') ?? '').toString().trim();

  await createCoupon({
    code: readText(form, 'code'),
    type: type as CouponType,
    value: readNumber(form, 'value'),
    min_order: readNumber(form, 'min_order'),
    // An <input type="date"> gives YYYY-MM-DD; store as a timestamp or null.
    expiry: expiryRaw === '' ? null : new Date(expiryRaw).toISOString(),
  });
  revalidatePath('/admin/coupons');
}

// Toggle a coupon on/off, or delete it.
export async function toggleCouponActiveAction(id: number, active: boolean): Promise<void> {
  await requireAdmin();
  await setCouponActive(id, active);
  revalidatePath('/admin/coupons');
}
export async function deleteCouponAction(id: number): Promise<void> {
  await requireAdmin();
  await deleteCoupon(id);
  revalidatePath('/admin/coupons');
}

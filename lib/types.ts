/**
 * lib/types.ts
 *
 * Shared TypeScript shapes for our database rows. Keeping them in one place
 * means the data layer, the storefront, and the admin panel all agree on the
 * exact shape of a Category / Product.
 *
 * NOTE: the `pg` driver returns NUMERIC columns as strings and TIMESTAMPTZ as
 * Date objects. Our data-layer mappers (lib/categories.ts, lib/products.ts)
 * convert those into the clean number/string types declared here, so the rest
 * of the app never deals with raw driver quirks.
 */

// The three kinds of category the business uses. 'seasonal'/'trending' exist so
// a section can be renamed (e.g. "Summer" → "Winter") from the admin panel.
export type CategoryType = 'permanent' | 'seasonal' | 'trending';

export interface Category {
  id: number;
  name: string;
  slug: string;
  type: CategoryType;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface Product {
  id: number;
  name: string;
  description: string | null;
  price: number; // selling price
  mrp: number; // "maximum retail price" — shown struck-through
  discount: number; // whole-number %, auto-computed by the DB
  stock: number;
  unit: string | null; // e.g. "500g"
  image_url: string | null;
  category_id: number | null;
  is_active: boolean;
  is_trending: boolean;
}

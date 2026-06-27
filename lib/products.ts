/**
 * lib/products.ts
 *
 * Domain data-access layer for PRODUCTS. All product SQL lives here. The DB
 * computes `discount` automatically (see schema), so callers only ever provide
 * price + mrp — the discount is read back, never written.
 */

import { query, queryOne } from './db';
import type { Product } from './types';

// Raw row from Postgres. NUMERIC columns arrive as strings, so we type them as
// strings here and convert to numbers in the mapper below.
interface ProductRow {
  id: number;
  name: string;
  description: string | null;
  price: string;
  mrp: string;
  discount: number;
  stock: number;
  unit: string | null;
  image_url: string | null;
  category_id: number | null;
  is_active: boolean;
  is_trending: boolean;
}

// Convert a raw row into a clean Product (money strings → numbers). Centralising
// this means no component ever has to remember that price comes back as a string.
function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    mrp: Number(row.mrp),
    discount: row.discount,
    stock: row.stock,
    unit: row.unit,
    image_url: row.image_url,
    category_id: row.category_id,
    is_active: row.is_active,
    is_trending: row.is_trending,
  };
}

// The columns every product query selects (kept in one constant so the SELECT
// list and the ProductRow type can't drift apart).
const PRODUCT_COLUMNS = `
  id, name, description, price, mrp, discount, stock, unit,
  image_url, category_id, is_active, is_trending
`;

/**
 * List products with optional filters:
 *   activeOnly   - storefront passes true to hide disabled products.
 *   categoryId   - limit to one category.
 *   trendingOnly - only products flagged is_trending (for the Trending row).
 * The admin panel calls it with no filters to see everything.
 */
export async function getProducts(
  opts: { activeOnly?: boolean; categoryId?: number; trendingOnly?: boolean } = {},
): Promise<Product[]> {
  // Build the WHERE clause from whichever filters were requested, using
  // parameterised placeholders ($1, $2...) so it stays injection-safe.
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (opts.activeOnly) {
    conditions.push('is_active = TRUE');
  }
  if (opts.categoryId !== undefined) {
    params.push(opts.categoryId);
    conditions.push(`category_id = $${params.length}`);
  }
  if (opts.trendingOnly) {
    conditions.push('is_trending = TRUE');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await query<ProductRow>(
    `SELECT ${PRODUCT_COLUMNS} FROM products ${where} ORDER BY created_at DESC`,
    params,
  );
  return rows.map(mapProduct);
}

/**
 * Fetch many products by their ids in ONE query (used to price a cart).
 * Only ACTIVE products are returned — a product the owner has hidden or removed
 * simply drops out of the cart instead of being orderable. The order of results
 * is not guaranteed, so callers look items up by id.
 */
export async function getProductsByIds(ids: number[]): Promise<Product[]> {
  if (ids.length === 0) return [];
  // ANY($1) lets us pass the whole id array as a single safe parameter.
  const rows = await query<ProductRow>(
    `SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = ANY($1) AND is_active = TRUE`,
    [ids],
  );
  return rows.map(mapProduct);
}

// Fetch one product by id (used by the edit screen). Null if not found.
export async function getProductById(id: number): Promise<Product | null> {
  const row = await queryOne<ProductRow>(
    `SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = $1`,
    [id],
  );
  return row ? mapProduct(row) : null;
}

// Shape used when creating/updating — note there is NO discount field; the DB
// derives it. category_id is optional (a product can be uncategorised).
export interface ProductInput {
  name: string;
  description?: string | null;
  price: number;
  mrp: number;
  stock: number;
  unit?: string | null;
  image_url?: string | null;
  category_id?: number | null;
  is_active?: boolean;
  is_trending?: boolean;
}

// Insert a new product. Returns the created row (with the auto discount filled in).
export async function createProduct(input: ProductInput): Promise<Product> {
  const row = await queryOne<ProductRow>(
    `INSERT INTO products
       (name, description, price, mrp, stock, unit, image_url, category_id, is_active, is_trending)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING ${PRODUCT_COLUMNS}`,
    [
      input.name,
      input.description ?? null,
      input.price,
      input.mrp,
      input.stock,
      input.unit ?? null,
      input.image_url ?? null,
      input.category_id ?? null,
      input.is_active ?? true,
      input.is_trending ?? false,
    ],
  );
  return mapProduct(row!);
}

// Update an existing product's fields. discount recalculates itself in the DB.
export async function updateProduct(id: number, input: ProductInput): Promise<void> {
  await query(
    `UPDATE products SET
        name = $2, description = $3, price = $4, mrp = $5, stock = $6,
        unit = $7, image_url = $8, category_id = $9, is_active = $10, is_trending = $11
      WHERE id = $1`,
    [
      id,
      input.name,
      input.description ?? null,
      input.price,
      input.mrp,
      input.stock,
      input.unit ?? null,
      input.image_url ?? null,
      input.category_id ?? null,
      input.is_active ?? true,
      input.is_trending ?? false,
    ],
  );
}

// Quick toggles used by the product list (no full form needed).
export async function setProductActive(id: number, active: boolean): Promise<void> {
  await query('UPDATE products SET is_active = $2 WHERE id = $1', [id, active]);
}
export async function setProductTrending(id: number, trending: boolean): Promise<void> {
  await query('UPDATE products SET is_trending = $2 WHERE id = $1', [id, trending]);
}

// Permanently delete a product.
export async function deleteProduct(id: number): Promise<void> {
  await query('DELETE FROM products WHERE id = $1', [id]);
}

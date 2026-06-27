/**
 * lib/categories.ts
 *
 * Domain data-access layer for CATEGORIES. Every category-related SQL statement
 * lives here (going through lib/db), so components and admin actions never write
 * raw queries themselves — they call these well-named, commented helpers.
 */

import { query, queryOne } from './db';
import type { Category, CategoryType } from './types';

// Raw row as it comes back from Postgres (before we tidy the types).
interface CategoryRow {
  id: number;
  name: string;
  slug: string;
  type: CategoryType;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
}

// Turn a DB row into our clean Category type. (Trivial today, but it gives us
// one obvious place to adjust if the row shape and app shape ever diverge.)
function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    type: row.type,
    icon: row.icon,
    sort_order: row.sort_order,
    is_active: row.is_active,
  };
}

// Turn a human name into a URL-safe slug, e.g. "Summer Essentials" → "summer-essentials".
// Used when creating/renaming a category so we never hand-type slugs.
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-') // non-alphanumerics become hyphens
    .replace(/^-+|-+$/g, ''); // trim leading/trailing hyphens
}

/**
 * List categories, ordered the way they should appear on screen (sort_order).
 * Pass { activeOnly: true } for the storefront (hide disabled ones); the admin
 * panel calls it without that to see everything.
 */
export async function getCategories(
  opts: { activeOnly?: boolean } = {},
): Promise<Category[]> {
  const where = opts.activeOnly ? 'WHERE is_active = TRUE' : '';
  const rows = await query<CategoryRow>(
    `SELECT id, name, slug, type, icon, sort_order, is_active
       FROM categories
       ${where}
       ORDER BY sort_order ASC, name ASC`,
  );
  return rows.map(mapCategory);
}

// Fetch a single category by id (used by the edit screen). Null if not found.
export async function getCategoryById(id: number): Promise<Category | null> {
  const row = await queryOne<CategoryRow>(
    `SELECT id, name, slug, type, icon, sort_order, is_active
       FROM categories WHERE id = $1`,
    [id],
  );
  return row ? mapCategory(row) : null;
}

/**
 * Create a category. We auto-generate the slug from the name and, when no
 * sort_order is given, place the new category at the end (max + 1) so it shows
 * up last until the owner reorders it.
 */
export async function createCategory(input: {
  name: string;
  type: CategoryType;
  icon?: string | null;
  is_active?: boolean;
}): Promise<Category> {
  // Find the current highest sort_order so the new one goes to the bottom.
  const last = await queryOne<{ max: number | null }>(
    'SELECT MAX(sort_order) AS max FROM categories',
  );
  const nextOrder = (last?.max ?? 0) + 1;

  const row = await queryOne<CategoryRow>(
    `INSERT INTO categories (name, slug, type, icon, sort_order, is_active)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, slug, type, icon, sort_order, is_active`,
    [
      input.name,
      slugify(input.name),
      input.type,
      input.icon ?? null,
      nextOrder,
      input.is_active ?? true,
    ],
  );
  return mapCategory(row!);
}

/**
 * Update a category's editable fields (rename, change type/icon, activate).
 * Renaming also refreshes the slug so URLs stay readable.
 */
export async function updateCategory(
  id: number,
  input: {
    name: string;
    type: CategoryType;
    icon?: string | null;
    is_active?: boolean;
  },
): Promise<void> {
  await query(
    `UPDATE categories
        SET name = $2, slug = $3, type = $4, icon = $5, is_active = $6
      WHERE id = $1`,
    [
      id,
      input.name,
      slugify(input.name),
      input.type,
      input.icon ?? null,
      input.is_active ?? true,
    ],
  );
}

// Flip a category's active flag (quick show/hide from the list).
export async function setCategoryActive(id: number, active: boolean): Promise<void> {
  await query('UPDATE categories SET is_active = $2 WHERE id = $1', [id, active]);
}

// Permanently delete a category. Its products are kept but become uncategorised
// (the FK uses ON DELETE SET NULL), so nothing is silently destroyed.
export async function deleteCategory(id: number): Promise<void> {
  await query('DELETE FROM categories WHERE id = $1', [id]);
}

/**
 * Move a category up or down in the on-screen order by SWAPPING its sort_order
 * with its nearest neighbour in that direction. This is what the up/down arrows
 * in the admin panel call. If there is no neighbour (already top/bottom), it
 * does nothing.
 */
export async function moveCategory(id: number, direction: 'up' | 'down'): Promise<void> {
  // All categories in display order; we find the target and its neighbour.
  const all = await getCategories();
  const index = all.findIndex((c) => c.id === id);
  if (index === -1) return;

  const neighbourIndex = direction === 'up' ? index - 1 : index + 1;
  if (neighbourIndex < 0 || neighbourIndex >= all.length) return; // at an edge

  const current = all[index];
  const neighbour = all[neighbourIndex];

  // Swap the two sort_order values so they trade places on screen.
  await query('UPDATE categories SET sort_order = $2 WHERE id = $1', [
    current.id,
    neighbour.sort_order,
  ]);
  await query('UPDATE categories SET sort_order = $2 WHERE id = $1', [
    neighbour.id,
    current.sort_order,
  ]);
}

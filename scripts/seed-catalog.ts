/**
 * scripts/seed-catalog.ts
 *
 * OPTIONAL sample data so the storefront has something to show during
 * development. It is NOT part of `db:setup` — the shop owner's real catalog
 * should come from the admin panel. Run it manually with:
 *
 *   npm run db:seed:catalog            (locally)
 *   docker compose exec app npm run db:seed:catalog   (in Docker)
 *
 * It is a no-op if products already exist, so it won't duplicate or clobber
 * real data.
 */

import { pool } from '../lib/db';
import { getProducts, createProduct } from '../lib/products';
import { createCategory, getCategories } from '../lib/categories';
import type { CategoryType } from '../lib/types';

// Sample categories. Note the 'seasonal' one — it demonstrates the rename-later
// feature (e.g. "Summer Essentials" → "Winter Essentials" from the panel).
const SAMPLE_CATEGORIES: { name: string; type: CategoryType; icon: string }[] = [
  { name: 'Fruits & Vegetables', type: 'permanent', icon: '🥦' },
  { name: 'Dairy & Bakery', type: 'permanent', icon: '🥛' },
  { name: 'Snacks & Drinks', type: 'permanent', icon: '🍿' },
  { name: 'Summer Essentials', type: 'seasonal', icon: '☀️' },
];

// Sample products keyed by category name (resolved to ids after categories exist).
// `price`/`mrp` differ so the auto-discount badge is visible; one item has 0 stock
// to demonstrate the "Out of stock" state.
const SAMPLE_PRODUCTS: {
  category: string;
  name: string;
  price: number;
  mrp: number;
  stock: number;
  unit: string;
  is_trending?: boolean;
}[] = [
  { category: 'Fruits & Vegetables', name: 'Bananas', price: 40, mrp: 50, stock: 80, unit: '1 dozen', is_trending: true },
  { category: 'Fruits & Vegetables', name: 'Tomatoes', price: 30, mrp: 40, stock: 50, unit: '500g' },
  { category: 'Dairy & Bakery', name: 'Amul Butter', price: 56, mrp: 60, stock: 30, unit: '100g', is_trending: true },
  { category: 'Dairy & Bakery', name: 'Brown Bread', price: 45, mrp: 50, stock: 0, unit: '400g' },
  { category: 'Snacks & Drinks', name: 'Potato Chips', price: 20, mrp: 20, stock: 100, unit: '52g' },
  { category: 'Summer Essentials', name: 'Cold Drink 750ml', price: 38, mrp: 45, stock: 60, unit: '750ml', is_trending: true },
];

async function seedCatalog(): Promise<void> {
  // Bail out early if there's already a catalog, so we never duplicate.
  const existing = await getProducts();
  if (existing.length > 0) {
    console.log(`ℹ️  Products already exist (${existing.length}); skipping sample seed.`);
    return;
  }

  console.log('Seeding sample categories...');
  for (const cat of SAMPLE_CATEGORIES) {
    await createCategory({ name: cat.name, type: cat.type, icon: cat.icon });
    console.log(`  • category: ${cat.name}`);
  }

  // Build a name → id lookup so products can be linked to their category.
  const categories = await getCategories();
  const idByName = new Map(categories.map((c) => [c.name, c.id]));

  console.log('Seeding sample products...');
  for (const p of SAMPLE_PRODUCTS) {
    await createProduct({
      name: p.name,
      price: p.price,
      mrp: p.mrp,
      stock: p.stock,
      unit: p.unit,
      category_id: idByName.get(p.category) ?? null,
      is_trending: p.is_trending ?? false,
    });
    console.log(`  • product: ${p.name}`);
  }

  console.log('✅ Sample catalog seeded.');
}

seedCatalog()
  .catch((error) => {
    console.error('❌ Catalog seed failed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

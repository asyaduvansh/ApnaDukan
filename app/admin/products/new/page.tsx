/**
 * app/admin/products/new/page.tsx
 *
 * "Add product" screen. It loads the category list (for the dropdown) and the
 * currency symbol, then renders the shared ProductForm wired to the create action.
 */

import Link from 'next/link';
import ProductForm from '@/components/admin/ProductForm';
import { getCategories } from '@/lib/categories';
import { getSetting } from '@/lib/settings';
import { createProductAction } from '../../actions';

export const dynamic = 'force-dynamic';

export default async function NewProductPage() {
  const [categories, currencySymbol] = await Promise.all([
    getCategories(),
    getSetting('currency_symbol'),
  ]);

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-4 flex items-center gap-2">
        <Link href="/admin/products" className="text-sm text-gray-500 hover:underline">
          ← Products
        </Link>
        <h1 className="text-xl font-bold">Add product</h1>
      </div>

      {/* No `product` prop → the form renders blank in "create" mode. */}
      <ProductForm
        action={createProductAction}
        categories={categories}
        currencySymbol={currencySymbol}
      />
    </div>
  );
}

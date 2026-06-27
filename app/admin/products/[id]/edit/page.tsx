/**
 * app/admin/products/[id]/edit/page.tsx
 *
 * "Edit product" screen. Loads the product by the id in the URL, pre-fills the
 * shared ProductForm, and binds the update action to that id so submitting saves
 * to the right row.
 */

import Link from 'next/link';
import { notFound } from 'next/navigation';
import ProductForm from '@/components/admin/ProductForm';
import { getProductById } from '@/lib/products';
import { getCategories } from '@/lib/categories';
import { getSetting } from '@/lib/settings';
import { updateProductAction } from '../../../actions';
import { assertAdminAccess } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export default async function EditProductPage({
  params,
}: {
  params: { id: string };
}) {
  // Block non-admins before any data loads (see lib/admin).
  await assertAdminAccess();
  // The id comes from the URL as a string; turn it into a number to look up.
  const id = Number(params.id);
  const [product, categories, currencySymbol] = await Promise.all([
    getProductById(id),
    getCategories(),
    getSetting('currency_symbol'),
  ]);

  // If the id is bad or the product was deleted, show the standard 404 page.
  if (!product) notFound();

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-4 flex items-center gap-2">
        <Link href="/admin/products" className="text-sm text-gray-500 hover:underline">
          ← Products
        </Link>
        <h1 className="text-xl font-bold">Edit product</h1>
      </div>

      {/* Bind the product id into the update action so the form knows which row
          to save. The `product` prop pre-fills every field. */}
      <ProductForm
        action={updateProductAction.bind(null, product.id)}
        categories={categories}
        currencySymbol={currencySymbol}
        product={product}
      />
    </div>
  );
}

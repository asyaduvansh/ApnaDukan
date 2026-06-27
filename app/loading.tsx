/**
 * app/loading.tsx
 *
 * Storefront loading state. Next shows this automatically while the home page's
 * server data (settings + catalog) is being fetched, so the user sees the app
 * shell + shimmering product placeholders instead of a blank screen.
 */

import { Skeleton, CategoryRowSkeleton } from '@/components/ui/Skeleton';

export default function HomeLoading() {
  return (
    <main className="min-h-screen bg-gray-50">
      {/* Banner placeholder */}
      <div className="bg-emerald-600 px-4 py-3">
        <Skeleton className="h-5 w-32 bg-emerald-500" />
      </div>
      <div className="mx-auto max-w-md">
        {/* Search bar placeholder */}
        <div className="px-4 pt-3">
          <Skeleton className="h-10 w-full" />
        </div>
        {/* A few section placeholders */}
        <CategoryRowSkeleton />
        <CategoryRowSkeleton />
      </div>
    </main>
  );
}

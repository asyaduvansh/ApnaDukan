/**
 * app/admin/loading.tsx
 *
 * Loading placeholder shared by the admin screens while their data loads.
 */

import { Skeleton } from '@/components/ui/Skeleton';

export default function AdminLoading() {
  return (
    <div>
      <Skeleton className="mb-4 h-6 w-40" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
      <Skeleton className="mt-6 h-40 w-full" />
    </div>
  );
}

/**
 * app/orders/loading.tsx
 *
 * Loading placeholder for the order history list while it's fetched on the server.
 */

import { Skeleton } from '@/components/ui/Skeleton';

export default function OrdersLoading() {
  return (
    <main className="mx-auto min-h-screen max-w-md bg-gray-50">
      <div className="border-b bg-white px-4 py-3">
        <Skeleton className="h-5 w-28" />
      </div>
      <div className="space-y-2 p-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    </main>
  );
}

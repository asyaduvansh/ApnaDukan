/**
 * components/ui/Skeleton.tsx
 *
 * Reusable shimmering placeholder blocks for loading states. Using these (via the
 * route-level loading.tsx files) makes the app feel fast: the layout appears
 * instantly with greyed placeholders while the real data streams in.
 */

// A single grey, pulsing block. Pass Tailwind sizing/utility classes.
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-gray-200 ${className}`} />;
}

// A product-card-shaped placeholder, matching ProductCard's footprint.
export function ProductCardSkeleton() {
  return (
    <div className="w-36 shrink-0 rounded-xl border border-gray-200 bg-white p-2">
      <Skeleton className="mb-2 h-24 w-full" />
      <Skeleton className="mb-1 h-3 w-3/4" />
      <Skeleton className="mb-2 h-3 w-1/2" />
      <Skeleton className="h-6 w-full" />
    </div>
  );
}

// A horizontal row of product-card skeletons (one storefront section).
export function CategoryRowSkeleton() {
  return (
    <section className="py-3">
      <Skeleton className="mb-2 ml-4 h-4 w-32" />
      <div className="flex gap-3 overflow-hidden px-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </section>
  );
}

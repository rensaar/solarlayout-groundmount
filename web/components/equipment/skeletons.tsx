import { Skeleton } from "@rensaar/ui";

/** The outline of a catalog list while it loads. */
export function ItemListSkeleton() {
  return (
    <div className="grid gap-4" aria-busy="true">
      {[0, 1, 2, 3, 4].map((row) => (
        <Skeleton key={row} variant="text" className="w-full" />
      ))}
    </div>
  );
}

/** The outline of an item's page while it loads. */
export function ItemDetailSkeleton() {
  return (
    <div className="grid gap-6" aria-busy="true">
      <Skeleton variant="text" className="w-1/3" />
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <Skeleton key={row} variant="text" className="w-full" />
      ))}
    </div>
  );
}

import { LoadingRegion } from "@/components/skeletons";
import { Skeleton } from "@rensaar/ui";

/** A map page while it loads: its bar, then the panel beside the map. */
export function ReviewSkeleton() {
  return (
    <LoadingRegion className="flex h-full flex-col">
      <Skeleton className="h-topbar-height w-full" />
      <div className="grid flex-1 gap-4 p-4 tablet:grid-cols-review-summary">
        <Skeleton className="hidden tablet:block" />
        <Skeleton />
      </div>
    </LoadingRegion>
  );
}

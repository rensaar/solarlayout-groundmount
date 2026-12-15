import { FieldsSkeleton, LoadingRegion } from "@/components/skeletons";
import { Skeleton } from "@rensaar/ui";

// While Clerk's form loads: its outline, so the page does not jump.
export default function Loading() {
  return (
    <LoadingRegion className="grid gap-5">
      <Skeleton variant="text" className="w-1/2" />
      <FieldsSkeleton count={1} />
      <Skeleton className="h-control-lg" />
    </LoadingRegion>
  );
}

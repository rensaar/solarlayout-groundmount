import { Skeleton } from "@rensaar/ui";
import { KindPage } from "@/components/equipment/kind-page";
import { catalogTrail } from "@/components/equipment/trail";
import { LoadingRegion } from "@/components/skeletons";

export default function Loading() {
  return (
    <KindPage trail={catalogTrail("tenant")}>
      <LoadingRegion className="max-w-prose">
        <Skeleton className="h-32" />
      </LoadingRegion>
    </KindPage>
  );
}

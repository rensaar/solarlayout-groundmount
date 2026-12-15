import { KindPage } from "@/components/equipment/kind-page";
import { catalogTrail } from "@/components/equipment/trail";
import { ListSkeleton } from "@/components/skeletons";

// The same frame as the page, so nothing jumps when it arrives.
export default function Loading() {
  return (
    <KindPage trail={catalogTrail("tenant")}>
      <ListSkeleton />
    </KindPage>
  );
}

import { KindPage } from "@/components/equipment/kind-page";
import { catalogTrail } from "@/components/equipment/trail";
import { DetailsSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <KindPage trail={catalogTrail("tenant")}>
      <DetailsSkeleton count={8} />
    </KindPage>
  );
}

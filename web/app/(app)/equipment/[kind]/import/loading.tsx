import { AppShellBody } from "@rensaar/ui";
import { KindHeader } from "@/components/equipment/kind-header";
import { ItemDetailSkeleton } from "@/components/equipment/skeletons";

export default function Loading() {
  return (
    <>
      <KindHeader />
      <AppShellBody className="grid max-w-tablet content-start gap-4">
        <ItemDetailSkeleton />
      </AppShellBody>
    </>
  );
}

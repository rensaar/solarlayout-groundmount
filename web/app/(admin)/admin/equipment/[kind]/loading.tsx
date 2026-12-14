import { AppShellBody } from "@rensaar/ui";
import { KindHeader } from "@/components/equipment/kind-header";
import { ItemListSkeleton } from "@/components/equipment/skeletons";

// The same frame as the page, so nothing jumps when it arrives.
export default function Loading() {
  return (
    <>
      <KindHeader />
      <AppShellBody className="grid content-start gap-4">
        <ItemListSkeleton />
      </AppShellBody>
    </>
  );
}

import { Container } from "@rensaar/ui";
import { DetailsSkeleton } from "@/components/skeletons";

// Shown while the page's shell loads; the build details have their own
// skeleton inside <Suspense>.
export default function Loading() {
  return (
    <Container className="max-w-prose py-12">
      <DetailsSkeleton count={2} />
    </Container>
  );
}

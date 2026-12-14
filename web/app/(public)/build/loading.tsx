import { Container, Skeleton } from "@rensaar/ui";

// Shown while the page's shell loads; the build details have their own
// skeleton inside <Suspense>.
export default function Loading() {
  return (
    <Container className="grid gap-4 py-8" aria-busy="true">
      <Skeleton variant="text" className="w-1/2" />
      <Skeleton variant="text" className="w-3/4" />
    </Container>
  );
}

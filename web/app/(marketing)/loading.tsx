import { Container, Skeleton } from "@rensaar/ui";
import { LoadingRegion } from "@/components/skeletons";

// The public pages are prerendered, so this rarely shows. Like every route
// group it has one: a page added later may read data at request time.
export default function Loading() {
  return (
    <Container className="max-w-prose py-12">
      <LoadingRegion className="grid gap-4">
        <Skeleton variant="text" className="w-1/2" />
        <Skeleton variant="text" className="w-3/4" />
      </LoadingRegion>
    </Container>
  );
}

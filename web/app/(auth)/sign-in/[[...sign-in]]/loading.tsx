import { Container, Skeleton } from "@rensaar/ui";

// While Clerk's form loads: its outline, so the page does not jump.
export default function Loading() {
  return (
    <Container
      className="grid max-w-tablet justify-items-center gap-4 py-8"
      aria-busy="true"
    >
      <Skeleton variant="text" className="w-1/2" />
      <Skeleton variant="text" className="w-3/4" />
    </Container>
  );
}

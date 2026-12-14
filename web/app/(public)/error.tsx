"use client";

import { useEffect } from "react";
import { Alert, Button, Container, Heading } from "@rensaar/ui";
import { messages } from "@/lib/messages";

// An error on a public page. The Nav and footer stay, so the person can try
// again or go elsewhere.
export default function PublicError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    // Reported to the error tracker once observability is chosen (phase 9).
    console.error(error);
  }, [error]);
  const s = messages.states;
  return (
    <Container className="grid max-w-tablet gap-4 py-8">
      <Heading level={1}>{s.pageNotLoaded}</Heading>
      <Alert tone="error" role="alert">
        {s.pageNotLoadedDetail} <code>{error.digest ?? s.noReference}</code>
      </Alert>
      <div>
        <Button variant="primary" onClick={() => retry()}>
          {s.tryAgain}
        </Button>
      </div>
    </Container>
  );
}

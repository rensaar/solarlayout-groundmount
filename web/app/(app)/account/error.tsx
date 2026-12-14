"use client";

import { useEffect } from "react";
import { Alert, AppShellBody, Button } from "@rensaar/ui";
import { PageHeader } from "@/components/page-header";
import { messages } from "@/lib/messages";

// The shell and sidebar stay, so the person can try again or go elsewhere.
export default function AccountError({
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
    <>
      <PageHeader title={messages.account.title} />
      <AppShellBody className="grid max-w-tablet content-start gap-4">
        <Alert tone="error" title={s.pageNotLoaded} role="alert">
          {s.pageNotLoadedDetail} <code>{error.digest ?? s.noReference}</code>
        </Alert>
        <div>
          <Button variant="primary" onClick={() => retry()}>
            {s.tryAgain}
          </Button>
        </div>
      </AppShellBody>
    </>
  );
}

"use client";

import { useEffect } from "react";
import { Button, CableRouteArt, type SystemPageProps } from "@rensaar/ui";
import { MessagePage } from "@/components/page";
import { messages } from "@/lib/messages";

const s = messages.states;

export interface LoadError {
  error: Error & { digest?: string };
  retry: () => void;
}

/** The design system's server error page, in this app's words. */
export function errorMessage(
  { error, retry }: LoadError,
  title = s.pageNotLoaded,
  detail = s.pageNotLoadedDetail,
): SystemPageProps {
  return {
    role: "alert",
    code: s.error,
    art: <CableRouteArt />,
    title,
    children: (
      <>
        {detail} <code>{error.digest ?? s.noReference}</code>
      </>
    ),
    actions: (
      <Button variant="primary" onClick={() => retry()}>
        {s.tryAgain}
      </Button>
    ),
  };
}

/**
 * What an app page shows when it fails to load. The shell and sidebar stay,
 * so the person can try again or go elsewhere.
 */
export function PageError({
  title,
  ...failure
}: { title: string } & LoadError) {
  const { error } = failure;
  useEffect(() => {
    // Reported to the error tracker once observability is chosen (phase 9).
    console.error(error);
  }, [error]);
  return <MessagePage place={{ title }} {...errorMessage(failure)} />;
}

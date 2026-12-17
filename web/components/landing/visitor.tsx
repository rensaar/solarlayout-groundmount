// The public landing page is a placeholder mock. It is never a source of
// requirements. Requirements come only from docs/domain/, the ADRs, the
// architecture and GitHub issues.

import { type ReactNode, Suspense } from "react";
import { Show } from "@clerk/nextjs";

/**
 * One part of the landing page for someone signed in, another for a visitor.
 * Whether someone is signed in is request data, so it streams in behind
 * Suspense; until then the page shows the visitor's part, which most people
 * see, so nothing moves when it arrives.
 */
export function ForVisitor({
  signedIn,
  signedOut,
}: {
  signedIn: ReactNode;
  signedOut: ReactNode;
}) {
  return (
    <Suspense fallback={signedOut}>
      <Show when="signed-in" fallback={signedOut}>
        {signedIn}
      </Show>
    </Suspense>
  );
}

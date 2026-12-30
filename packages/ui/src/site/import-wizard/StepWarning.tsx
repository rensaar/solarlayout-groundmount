import type { ReactNode } from "react";
import { Alert } from "@rensaar/ui";

export interface AlertWords {
  title: string;
  body: ReactNode;
}

/** What is wrong with what is ticked in a step, before the person goes on. */
export function StepWarning({ warning }: { warning: AlertWords | undefined }) {
  return warning ? (
    <Alert role="status" tone="warning" title={warning.title}>
      {warning.body}
    </Alert>
  ) : null;
}

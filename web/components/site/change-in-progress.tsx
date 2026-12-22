import type { ReactNode } from "react";
import { Alert } from "@rensaar/ui";
import { fill, formatDate } from "@/application/projects/view";
import type { SiteImportOverview } from "@/domain/site";
import { messages } from "@/lib/messages";

const w = messages.site.inReview;

/**
 * A project's change in progress: what it was started from, and when. While
 * there is one, the pages outside its review offer only the way back to it
 * (ADR 043).
 */
export function ChangeInProgress({
  draft,
  held = false,
  action,
}: {
  draft: SiteImportOverview;
  /** The project is archived, so the change waits until it is restored. */
  held?: boolean;
  /** The way to the review, where the page does not offer it elsewhere. */
  action?: ReactNode;
}) {
  const date = formatDate(draft.createdAt);
  const file = draft.source.file;
  return (
    <Alert role="status" title={w.title} actions={action}>
      {file
        ? fill(held ? w.held : w.body, { file: file.name, date })
        : fill(held ? w.heldEdit : w.bodyEdit, {
            revision: draft.startedFrom ?? "",
            date,
          })}
    </Alert>
  );
}

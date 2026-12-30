"use client";

import { useEffect, useState } from "react";
import type { Review } from "@/application/site/view";
import {
  discardImport,
  redoChange,
  undoChange,
} from "@/components/site/actions";
import { type Change, NOTHING, useChanges } from "./use-changes";
import { useReview } from "./use-review";

/**
 * A draft of the site as a page works on it, an import or an edit: how it is
 * now, the way to change it, and to undo, redo, save and discard.
 */
export function useDraft(projectId: string, review: Review) {
  const { reread, ...now } = useReview(review);
  const changes = useChanges(now.draft, reread);
  const { change, changeAnyway, pending } = changes;
  const ref = { projectId, importId: now.draft.id };
  /** From the click until the page leaves for the site. */
  const [saving, setSaving] = useState(false);
  // The browser's Back may show this page again.
  useEffect(() => () => setSaving(false), []);
  const [discarding, setDiscarding] = useState(false);

  return {
    /** The draft as it is, with its shapes. */
    now,
    /** The changes on their way, and what became of them. */
    changes,
    /** What each change names. */
    ref,
    undo: () =>
      void change(async (version, draft) =>
        // A second quick click leaves nothing to undo.
        draft.canUndo ? undoChange({ ...ref, version }) : NOTHING,
      ),
    redo: () =>
      void change(async (version, draft) =>
        // A value typed just before leaves nothing to redo.
        draft.canRedo ? redoChange({ ...ref, version }) : NOTHING,
      ),
    saving,
    /** Saves with [step]. A refusal comes back, and so does the save when a change just before it did not come through. */
    save(step: Change) {
      setSaving(true);
      void change(step).then((isSaved) => {
        if (!isSaved) setSaving(false);
      });
    },
    /** Asks before the draft is discarded. */
    askToDiscard: () => setDiscarding(true),
    /** The question, for its window. */
    discard: {
      open: discarding,
      onOpenChange: setDiscarding,
      pending,
      // A discarded draft opens the project; only a refusal comes back.
      onDiscard: () =>
        void changeAnyway(async (version) => {
          const step = await discardImport({ ...ref, version });
          setDiscarding(false);
          return step;
        }),
    },
  };
}

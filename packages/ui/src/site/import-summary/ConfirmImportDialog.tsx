"use client";

import type { ReactNode } from "react";
import { Button } from "@rensaar/ui";
import {
  Dialog,
  DialogActions,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@rensaar/ui";
import { fill, plural } from "../lib/words.ts";
import type { ConfirmImportWords } from "./words.ts";
import type { NoticeKind, Readiness } from "../map/types.ts";

export interface ConfirmImportDialogProps {
  /** Whether it is open. Pass it with `onOpenChange` to control it. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The revision that confirming makes. */
  revision: number;
  /** The imported file's name. */
  file: string;
  /**
   * From the app's API, as for `ImportSummary`: the counts of shapes not
   * marked and of plots and obstacles removed come from its notices.
   */
  readiness: Readiness;
  /** Confirm import was pressed. The dialog closes. */
  onConfirm: () => void;
  /** The app's words, from its catalog. */
  words: ConfirmImportWords;
  /** A `DialogTrigger`, when the dialog isn't controlled. */
  children?: ReactNode;
}

/**
 * Asks to confirm an import, once nothing stops it: the revision it makes,
 * what is left out and removed, each a sentence of its own, and that a
 * revision never changes. Open it only when `readiness` has no blockers; when
 * it has some, `ImportSummary` says what is left instead.
 */
export function ConfirmImportDialog({
  open,
  defaultOpen,
  onOpenChange,
  revision,
  file,
  readiness,
  onConfirm,
  words: { confirm, confirmImport: words },
  children,
}: ConfirmImportDialogProps) {
  const count = (of: NoticeKind) =>
    readiness.notices.find(({ kind }) => kind === of)?.count ?? 0;
  const leftOut = count("unmarked");
  const removed = count("removed");
  return (
    <Dialog open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      {children}
      <DialogContent size="sm">
        <DialogHeader closeLabel={words.close}>
          <DialogTitle>{words.title}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <DialogDescription asChild>
            <div className="grid gap-2">
              <p>{fill(words.body, { revision: String(revision), file })}</p>
              {leftOut > 0 ? <p>{plural(leftOut, confirm.leftOut)}</p> : null}
              {removed > 0 ? <p>{plural(removed, confirm.removed)}</p> : null}
              <p className="mt-1 text-sm">{words.revisionNote}</p>
            </div>
          </DialogDescription>
        </DialogBody>
        <DialogActions>
          <DialogClose asChild>
            <Button>{words.cancel}</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="primary" onClick={onConfirm}>
              {words.confirm}
            </Button>
          </DialogClose>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@rensaar/ui";
import { fill, plural } from "../../lib/words";
import { leftOutCount, noticeCount, type Readiness } from "./readiness";
import type { ConfirmImportWords } from "./words";

export interface ConfirmImportDialogProps {
  words: ConfirmImportWords;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The revision that confirming makes. */
  revision: number;
  /** The imported file's name. A draft of names and facts has none. */
  file?: string;
  /** From the API: how many shapes are left out, and plots and obstacles removed. */
  readiness: Readiness;
  /** Confirm import was pressed. The dialog closes. */
  onConfirm: () => void;
}

/**
 * Asks to confirm an import, once nothing stops it: the revision it makes,
 * what is left out and removed, each a sentence of its own, and that a
 * revision never changes. Open it only when `readiness` has no blockers; when
 * it has some, `ImportSummary` says what is left instead.
 */
export function ConfirmImportDialog({
  words,
  open,
  onOpenChange,
  revision,
  file,
  readiness,
  onConfirm,
}: ConfirmImportDialogProps) {
  const { confirm, confirmImport } = words;
  const leftOut = leftOutCount(readiness);
  const removed = noticeCount(readiness, "removed");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader closeLabel={confirmImport.close}>
          <DialogTitle>{confirmImport.title}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <DialogDescription asChild>
            <div className="grid gap-2">
              <p>
                {file === undefined
                  ? fill(confirmImport.bodyNoFile, {
                      revision: String(revision),
                    })
                  : fill(confirmImport.body, {
                      revision: String(revision),
                      file,
                    })}
              </p>
              {leftOut > 0 ? <p>{plural(leftOut, confirm.leftOut)}</p> : null}
              {removed > 0 ? <p>{plural(removed, confirm.removed)}</p> : null}
              <p className="mt-1 text-sm">{confirmImport.revisionNote}</p>
            </div>
          </DialogDescription>
        </DialogBody>
        <DialogActions>
          <DialogClose asChild>
            <Button>{confirmImport.cancel}</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="primary" onClick={onConfirm}>
              {confirmImport.confirm}
            </Button>
          </DialogClose>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

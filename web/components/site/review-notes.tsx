"use client";

import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Toast,
} from "@rensaar/ui";
import { plural } from "@/application/projects/view";
import { passedOverIn } from "@/application/site/view";
import { WithEmail } from "@/components/with-email";
import { messages } from "@/lib/messages";
import type { useChanges } from "./use-changes";

const r = messages.site.review;

/** What became of a change that the backend refused, or that some shapes could not take. */
export function ChangeNotes({
  changes: { failure, setFailure, passedOver, setPassedOver },
}: {
  changes: ReturnType<typeof useChanges>;
}) {
  return (
    <>
      <Toast
        tone="danger"
        open={failure !== undefined}
        onOpenChange={(open) => {
          if (!open) setFailure(undefined);
        }}
        description={
          failure ? <WithEmail>{failure.message}</WithEmail> : undefined
        }
        dismissLabel={messages.states.close}
      >
        {failure?.title ?? r.failed}
      </Toast>
      <Toast
        tone="warning"
        open={passedOver !== undefined}
        onOpenChange={(open) => {
          if (!open) setPassedOver(undefined);
        }}
        description={passedOverIn(r.passedOver.cause, passedOver ?? [])}
        dismissLabel={messages.states.close}
      >
        {plural(
          (passedOver ?? []).reduce((sum, it) => sum + it.count, 0),
          r.passedOver.title,
        )}
      </Toast>
    </>
  );
}

/** Asks before a draft is deleted. */
export function DiscardDialog({
  words,
  open,
  onOpenChange,
  pending,
  onDiscard,
}: {
  words: { title: string; body: string; keep: string; action: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  onDiscard: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader closeLabel={messages.states.close}>
          <DialogTitle>{words.title}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <DialogDescription>{words.body}</DialogDescription>
        </DialogBody>
        <DialogActions>
          <Button onClick={() => onOpenChange(false)}>{words.keep}</Button>
          <Button variant="danger" loading={pending} onClick={onDiscard}>
            {words.action}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
